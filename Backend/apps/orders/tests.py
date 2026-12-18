import hashlib
import hmac
import io
import json
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from PIL import Image
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.customer_authentication import CustomerRefreshToken
from apps.accounts.models import AccessPermission, Customer, Role, RolePermission, UserRole
from apps.products.models import Product

from .models import Artist, ArtistAppointment, Order, Payment

User = get_user_model()


class OrdersHitPayCustomizationFlowTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.customer = Customer.objects.create_user(
            email="buyer@example.com",
            password="StrongPassword123!",
            first_name="Jane",
            last_name="Buyer",
            phone_number="+639171234567",
            city="Makati",
        )
        self.other_customer = Customer.objects.create_user(
            email="other@example.com",
            password="StrongPassword123!",
            first_name="Other",
            last_name="User",
        )

        self.admin_user = User.objects.create_superuser(
            email="superadmin@example.com",
            password="AdminPassword123!",
        )
        self.staff_user = User.objects.create_user(
            email="validator@example.com",
            password="StaffPassword123!",
            is_staff=True,
        )

        self.product = Product.objects.create(
            product_name="Crystal Excellence Trophy",
            product_description="Custom crystal award",
            stocks=10,
            price=Decimal("2500.00"),
            product_type="Trophy",
            is_customizable=True,
        )

        self.artist = Artist.objects.create(
            name="Studio Artist One",
            email="artist1@awardscentral.ph",
            specialty="3D Crystal Engraving",
            is_active=True,
        )

        self.valid_deadline = (
            (timezone.now() + timedelta(hours=8)).date() + timedelta(days=15)
        ).isoformat()

    def _auth_customer(self, customer=None):
        target = customer or self.customer
        token = str(CustomerRefreshToken.for_customer(target).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def _auth_admin(self, user=None):
        target = user or self.admin_user
        token = str(RefreshToken.for_user(target).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def test_customization_and_appointment_blocked_before_payment(self):
        self._auth_customer()

        # Check access endpoint -> false before ordering
        access_res = self.client.get(
            f"/api/orders/customization-access/?product_id={self.product.id}"
        )
        self.assertEqual(access_res.status_code, status.HTTP_200_OK)
        self.assertFalse(access_res.data["has_access"])

        # Attempting to create a customization directly is blocked (403)
        cust_res = self.client.post(
            "/api/customizations/",
            {
                "product": self.product.id,
                "customization_name": "Unauthorized Design",
                "design_data": {"body": {"elements": []}},
            },
            format="json",
        )
        self.assertEqual(cust_res.status_code, status.HTTP_403_FORBIDDEN)

        # Create pending checkout order (unpaid)
        with override_settings(DEBUG=True, HITPAY_API_KEY="", HITPAY_SIMULATE_WHEN_UNCONFIGURED=True):
            checkout_res = self.client.post(
                "/api/orders/checkout/",
                {
                    "items": [{"product_id": self.product.id, "quantity": 2}],
                    "preferred_deadline": self.valid_deadline,
                    "order_notes": "Need gold ribbon",
                },
                format="json",
            )
        self.assertEqual(checkout_res.status_code, status.HTTP_201_CREATED)
        order_id = checkout_res.data["order"]["id"]
        order_item_id = checkout_res.data["order"]["items"][0]["id"]
        self.assertEqual(checkout_res.data["order"]["total_amount"], "5000.00")
        self.assertEqual(checkout_res.data["order"]["payment_status"], "pending")

        # Still blocked while order is pending_payment
        cust_res_2 = self.client.post(
            "/api/customizations/",
            {
                "product": self.product.id,
                "order_item": order_item_id,
                "customization_name": "Still Unpaid",
                "design_data": {"body": {"elements": []}},
            },
            format="json",
        )
        self.assertEqual(cust_res_2.status_code, status.HTTP_400_BAD_REQUEST)

        # Booking an artist appointment before payment is also blocked
        appt_res = self.client.post(
            "/api/orders/appointments/",
            {
                "order_item": order_item_id,
                "project_title": "Unpaid Project",
                "preferred_date": (timezone.now().date() + timedelta(days=2)).isoformat(),
                "preferred_time_slot": "09:00 AM - 10:00 AM",
                "meeting_type": "online",
            },
            format="json",
        )
        self.assertEqual(appt_res.status_code, status.HTTP_403_FORBIDDEN)

        # Admin cannot approve validation while payment is still pending
        self._auth_admin()
        val_res = self.client.post(
            f"/api/orders/admin/orders/{order_id}/validate/",
            {"validation_status": "approved"},
            format="json",
        )
        self.assertEqual(val_res.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(
        HITPAY_API_KEY="test-hitpay-api-key",
        HITPAY_WEBHOOK_SALT="test-webhook-salt",
        HITPAY_SALT="test-webhook-salt",
    )
    @patch("apps.orders.views.create_hitpay_payment_request")
    def test_full_hitpay_webhook_customization_appointment_and_admin_flow(
        self, mock_create_hp
    ):
        mock_create_hp.return_value = (
            {"amount": "2500.00"},
            {
                "id": "hp-req-uuid-123",
                "url": "https://securecheckout.sandbox.hit-pay.com/payment-request/hp-req-uuid-123",
                "status": "pending",
            },
        )

        self._auth_customer()
        checkout_res = self.client.post(
            "/api/orders/checkout/",
            {
                "items": [{"product_id": self.product.id, "quantity": 1}],
                "preferred_deadline": self.valid_deadline,
            },
            format="json",
        )
        self.assertEqual(checkout_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(checkout_res.data["mode"], "hitpay")
        order_number = checkout_res.data["order"]["order_number"]
        order_id = checkout_res.data["order"]["id"]
        order_item_id = checkout_res.data["order"]["items"][0]["id"]
        ref = checkout_res.data["reference_number"]

        # Invalid HitPay webhook signature must be rejected
        webhook_payload = {
            "payment_request_id": "hp-req-uuid-123",
            "reference_number": ref,
            "status": "completed",
            "payments": [{"id": "pmt-1", "payment_type": "gcash"}],
        }
        raw_body = json.dumps(webhook_payload).encode("utf-8")

        self.client.credentials()
        bad_wh = self.client.post(
            "/api/orders/hitpay/webhook/",
            data=raw_body,
            content_type="application/json",
            HTTP_HITPAY_SIGNATURE="bad-signature",
        )
        self.assertEqual(bad_wh.status_code, status.HTTP_401_UNAUTHORIZED)

        # Valid HitPay webhook marks order paid and deducts stock
        valid_sig = hmac.new(
            b"test-webhook-salt", raw_body, hashlib.sha256
        ).hexdigest()
        good_wh = self.client.post(
            "/api/orders/hitpay/webhook/",
            data=raw_body,
            content_type="application/json",
            HTTP_HITPAY_SIGNATURE=valid_sig,
            HTTP_HITPAY_EVENT_TYPE="completed",
        )
        self.assertEqual(good_wh.status_code, status.HTTP_200_OK)

        order = Order.objects.get(pk=order_id)
        self.assertEqual(order.payment_status, Order.PaymentStatus.COMPLETED)
        self.assertEqual(order.status, Order.OrderStatus.PAID)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stocks, 9)

        # Customer now has customization access!
        self._auth_customer()
        access_res = self.client.get(
            f"/api/orders/customization-access/?product_id={self.product.id}"
        )
        self.assertEqual(access_res.status_code, status.HTTP_200_OK)
        self.assertTrue(access_res.data["has_access"])

        # Other customer must still be denied
        self._auth_customer(self.other_customer)
        other_access = self.client.get(
            f"/api/orders/customization-access/?product_id={self.product.id}"
        )
        self.assertFalse(other_access.data["has_access"])

        # Buyer creates and submits customization
        self._auth_customer()
        cust_res = self.client.post(
            "/api/customizations/",
            {
                "product": self.product.id,
                "order_item": order_item_id,
                "customization_name": "MVP Trophy 2026",
                "design_data": {"front_direction": "+X", "body": {"elements": [{"text": "MVP"}]}},
            },
            format="json",
        )
        self.assertEqual(cust_res.status_code, status.HTTP_201_CREATED)
        cust_id = cust_res.data["id"]

        submit_res = self.client.post(f"/api/customizations/{cust_id}/submit/")
        self.assertEqual(submit_res.status_code, status.HTTP_200_OK)
        self.assertEqual(submit_res.data["customization"]["status"], "submitted")

        # Buyer books artist appointment for this customized project
        appt_res = self.client.post(
            "/api/orders/appointments/",
            {
                "order_item": order_item_id,
                "customization": cust_id,
                "project_title": "MVP Trophy 2026 Engraving",
                "preferred_date": (timezone.now().date() + timedelta(days=3)).isoformat(),
                "preferred_time_slot": "10:30 AM - 11:30 AM",
                "meeting_type": "online",
                "notes": "Please refine metallic foil border",
            },
            format="json",
        )
        self.assertEqual(appt_res.status_code, status.HTTP_201_CREATED)
        appt_id = appt_res.data["id"]
        self.assertEqual(appt_res.data["status"], "pending_assignment")

        # Staff user without RBAC permission is denied admin order validation
        self._auth_admin(self.staff_user)
        denied_val = self.client.post(
            f"/api/orders/admin/orders/{order_id}/validate/",
            {"validation_status": "approved"},
            format="json",
        )
        self.assertEqual(denied_val.status_code, status.HTTP_403_FORBIDDEN)

        # Grant orders.validate + appointments.assign to staff_user via RBAC
        role = Role.objects.create(name="Order Validator", code="order-validator")
        for code in ("orders.view", "orders.validate", "appointments.view", "appointments.assign"):
            perm = AccessPermission.objects.get(code=code)
            RolePermission.objects.create(role=role, permission=perm)
        UserRole.objects.create(user=self.staff_user, role=role)

        # Now staff_user can validate the paid order
        val_res = self.client.post(
            f"/api/orders/admin/orders/{order_id}/validate/",
            {
                "validation_status": "approved",
                "validation_notes": "HitPay GCash settlement verified.",
            },
            format="json",
        )
        self.assertEqual(val_res.status_code, status.HTTP_200_OK)
        self.assertEqual(val_res.data["order"]["validation_status"], "approved")
        self.assertEqual(val_res.data["order"]["status"], "validated")

        # Admin assigns artist to the project appointment
        assign_res = self.client.post(
            f"/api/orders/admin/appointments/{appt_id}/assign-artist/",
            {
                "artist_id": self.artist.id,
                "admin_notes": "Zoom link sent for 10:30 AM slot.",
            },
            format="json",
        )
        self.assertEqual(assign_res.status_code, status.HTTP_200_OK)
        self.assertEqual(assign_res.data["appointment"]["status"], "assigned")
        self.assertEqual(
            assign_res.data["appointment"]["artist_details"]["id"], self.artist.id
        )

        # Customer sees validated order & assigned artist in my-orders
        self._auth_customer()
        my_orders = self.client.get("/api/orders/my-orders/")
        self.assertEqual(my_orders.status_code, status.HTTP_200_OK)
        results = my_orders.data["results"] if "results" in my_orders.data else my_orders.data
        self.assertEqual(results[0]["order_number"], order_number)
        self.assertEqual(
            results[0]["appointments"][0]["artist_details"]["name"],
            "Studio Artist One",
        )

    def test_non_customizable_product_book_artist_only_and_online_only(self):
        non_custom_product = Product.objects.create(
            product_name="Classic Brass Medal",
            product_description="Standard brass medal",
            stocks=15,
            price=Decimal("450.00"),
            product_type="Medal",
            is_customizable=False,
        )

        self._auth_customer()

        with override_settings(
            DEBUG=True, HITPAY_API_KEY="", HITPAY_SIMULATE_WHEN_UNCONFIGURED=True
        ):
            checkout_res = self.client.post(
                "/api/orders/checkout/",
                {
                    "items": [{"product_id": non_custom_product.id, "quantity": 3}],
                    "preferred_deadline": self.valid_deadline,
                },
                format="json",
            )
        self.assertEqual(checkout_res.status_code, status.HTTP_201_CREATED)
        order_number = checkout_res.data["order"]["order_number"]
        order_item = checkout_res.data["order"]["items"][0]
        self.assertFalse(order_item["is_customizable"])

        # Blocked before payment
        unpaid_appt = self.client.post(
            "/api/orders/appointments/",
            {
                "order_item": order_item["id"],
                "project_title": "Brass Medal Consultation",
                "preferred_date": (timezone.now().date() + timedelta(days=2)).isoformat(),
                "preferred_time_slot": "01:30 PM - 02:30 PM",
                "meeting_type": "online",
            },
            format="json",
        )
        self.assertEqual(unpaid_appt.status_code, status.HTTP_403_FORBIDDEN)

        # Complete simulated HitPay payment
        with override_settings(DEBUG=True):
            verify_res = self.client.post(
                "/api/orders/hitpay/verify/",
                {"order_number": order_number, "action": "complete"},
                format="json",
            )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertEqual(verify_res.data["order"]["payment_status"], "completed")

        # On-site / in_store meeting_type must be rejected
        onsite_res = self.client.post(
            "/api/orders/appointments/",
            {
                "order_item": order_item["id"],
                "project_title": "Brass Medal Consultation",
                "preferred_date": (timezone.now().date() + timedelta(days=2)).isoformat(),
                "preferred_time_slot": "01:30 PM - 02:30 PM",
                "meeting_type": "in_store",
            },
            format="json",
        )
        self.assertEqual(onsite_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Online artist appointment succeeds for non-customizable product (no customization needed)
        online_res = self.client.post(
            "/api/orders/appointments/",
            {
                "order_item": order_item["id"],
                "project_title": "Brass Medal Consultation",
                "preferred_date": (timezone.now().date() + timedelta(days=2)).isoformat(),
                "preferred_time_slot": "01:30 PM - 02:30 PM",
                "meeting_type": "online",
                "notes": "Discuss ribbon color and text layout",
            },
            format="json",
        )
        self.assertEqual(online_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(online_res.data["meeting_type"], "online")
        self.assertIsNone(online_res.data["customization"])

        # Admin assigns artist
        self._auth_admin()
        assign_res = self.client.post(
            f"/api/orders/admin/appointments/{online_res.data['id']}/assign-artist/",
            {"artist_id": self.artist.id},
            format="json",
        )
        self.assertEqual(assign_res.status_code, status.HTTP_200_OK)
        self.assertEqual(assign_res.data["appointment"]["status"], "assigned")

    def test_admin_customers_list_and_order_history(self):
        self._auth_customer()
        with override_settings(
            DEBUG=True, HITPAY_API_KEY="", HITPAY_SIMULATE_WHEN_UNCONFIGURED=True
        ):
            checkout_res = self.client.post(
                "/api/orders/checkout/",
                {
                    "items": [{"product_id": self.product.id, "quantity": 2}],
                    "preferred_deadline": self.valid_deadline,
                },
                format="json",
            )
        order_number = checkout_res.data["order"]["order_number"]
        with override_settings(DEBUG=True):
            self.client.post(
                "/api/orders/hitpay/verify/",
                {"order_number": order_number, "action": "complete"},
                format="json",
            )

        # Unauthorized staff user denied
        self._auth_admin(self.staff_user)
        denied = self.client.get("/api/orders/admin/customers/")
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        # Superuser sees customers with aggregated orders & spend
        self._auth_admin()
        cust_list = self.client.get("/api/orders/admin/customers/?search=buyer@example.com")
        self.assertEqual(cust_list.status_code, status.HTTP_200_OK)
        results = cust_list.data["results"] if "results" in cust_list.data else cust_list.data
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["orders_count"], 1)
        self.assertEqual(results[0]["paid_orders_count"], 1)
        self.assertEqual(results[0]["total_spent"], "5000.00")

        # Customer order history endpoint returns full order details
        history_res = self.client.get(
            f"/api/orders/admin/customers/{self.customer.id}/orders/"
        )
        self.assertEqual(history_res.status_code, status.HTTP_200_OK)
        self.assertEqual(history_res.data["customer"]["email"], "buyer@example.com")
        self.assertEqual(len(history_res.data["orders"]), 1)
        self.assertEqual(history_res.data["orders"][0]["order_number"], order_number)

    def test_customization_saves_preview_image_and_appears_in_order_history(self):
        self._auth_customer()
        with override_settings(
            DEBUG=True, HITPAY_API_KEY="", HITPAY_SIMULATE_WHEN_UNCONFIGURED=True
        ):
            checkout_res = self.client.post(
                "/api/orders/checkout/",
                {
                    "items": [{"product_id": self.product.id, "quantity": 1}],
                    "preferred_deadline": self.valid_deadline,
                },
                format="json",
            )
        order_number = checkout_res.data["order"]["order_number"]
        order_item_id = checkout_res.data["order"]["items"][0]["id"]

        with override_settings(DEBUG=True):
            self.client.post(
                "/api/orders/hitpay/verify/",
                {"order_number": order_number, "action": "complete"},
                format="json",
            )

        # Create a small valid PNG image file
        img_buf = io.BytesIO()
        Image.new("RGBA", (32, 32), (212, 175, 55, 255)).save(img_buf, format="PNG")
        img_buf.seek(0)
        preview_file = SimpleUploadedFile(
            "custom-trophy.png", img_buf.read(), content_type="image/png"
        )

        cust_res = self.client.post(
            "/api/customizations/",
            {
                "product": self.product.id,
                "order_item": order_item_id,
                "customization_name": "Golden Trophy Preview",
                "design_data": json.dumps(
                    {"front_direction": "+X", "body": {"elements": []}}
                ),
                "preview_image": preview_file,
            },
            format="multipart",
        )
        self.assertEqual(cust_res.status_code, status.HTTP_201_CREATED, cust_res.data)
        self.assertTrue(cust_res.data["preview_image"])

        # Customer order history includes preview_image
        my_orders = self.client.get("/api/orders/my-orders/")
        self.assertEqual(my_orders.status_code, status.HTTP_200_OK)
        orders_list = my_orders.data["results"] if "results" in my_orders.data else my_orders.data
        cust_in_order = orders_list[0]["items"][0]["customizations"][0]
        self.assertTrue(cust_in_order["preview_image"])

        # Admin customer order history includes preview_image
        self._auth_admin()
        history_res = self.client.get(
            f"/api/orders/admin/customers/{self.customer.id}/orders/"
        )
        self.assertEqual(history_res.status_code, status.HTTP_200_OK)
        admin_cust = history_res.data["orders"][0]["items"][0]["customizations"][0]
        self.assertTrue(admin_cust["preview_image"])

    @override_settings(
        DEBUG=True, HITPAY_API_KEY="", HITPAY_SIMULATE_WHEN_UNCONFIGURED=True
    )
    def test_checkout_idempotency_and_rate_limiter(self):
        self._auth_customer()

        # Duplicate checkout with the same idempotency_key returns the same order
        first = self.client.post(
            "/api/orders/checkout/",
            {
                "items": [{"product_id": self.product.id, "quantity": 1}],
                "preferred_deadline": self.valid_deadline,
                "idempotency_key": "idem-key-001",
            },
            format="json",
        )
        second = self.client.post(
            "/api/orders/checkout/",
            {
                "items": [{"product_id": self.product.id, "quantity": 1}],
                "preferred_deadline": self.valid_deadline,
                "idempotency_key": "idem-key-001",
            },
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertEqual(
            first.data["order"]["order_number"],
            second.data["order"]["order_number"],
        )
        self.assertEqual(Order.objects.filter(customer=self.customer).count(), 1)

        # Exceeding 5/minute checkout throttle returns HTTP 429
        for i in range(3):
            res = self.client.post(
                "/api/orders/checkout/",
                {
                    "items": [{"product_id": self.product.id, "quantity": 1}],
                    "preferred_deadline": self.valid_deadline,
                    "idempotency_key": f"idem-rate-{i}",
                },
                format="json",
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        throttled = self.client.post(
            "/api/orders/checkout/",
            {
                "items": [{"product_id": self.product.id, "quantity": 1}],
                "preferred_deadline": self.valid_deadline,
                "idempotency_key": "idem-rate-blocked",
            },
            format="json",
        )
        self.assertEqual(throttled.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
