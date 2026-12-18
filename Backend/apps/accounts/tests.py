from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from .models import AccessPermission, Customer, PasswordResetCode, Role, RolePermission

User = get_user_model()


class AdminUsersAccessTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.superuser = User.objects.create_superuser(
            email="super@example.com",
            password="AdminPassword123!",
        )
        self.pending_user = User.objects.create_user(
            email="pending.staff@example.com",
            password="StaffPassword123!",
            first_name="Pending",
            last_name="Staff",
            is_staff=False,
            is_active=True,
        )
        self.role = Role.objects.create(name="Store Staff", code="store-staff")
        perm, _ = AccessPermission.objects.get_or_create(
            code="products.view",
            defaults={
                "name": "View Products",
                "page": "products",
                "action": "view",
            },
        )
        RolePermission.objects.get_or_create(role=self.role, permission=perm)

    def _auth_admin(self, user=None):
        target = user or self.superuser
        token = str(RefreshToken.for_user(target).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def test_profiles_lists_all_users_and_allows_granting_admin_access(self):
        self._auth_admin()

        res = self.client.get("/api/auth/profiles/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        results = res.data["results"] if "results" in res.data else res.data
        emails = {u["email"] for u in results}
        self.assertIn("super@example.com", emails)
        self.assertIn("pending.staff@example.com", emails)

        # Grant admin access explicitly
        grant_res = self.client.patch(
            f"/api/auth/profiles/{self.pending_user.id}/access/",
            {"is_staff": True},
            format="json",
        )
        self.assertEqual(grant_res.status_code, status.HTTP_200_OK)
        self.pending_user.refresh_from_db()
        self.assertTrue(self.pending_user.is_staff)

        # Revoke admin access
        revoke_res = self.client.patch(
            f"/api/auth/profiles/{self.pending_user.id}/access/",
            {"is_staff": False},
            format="json",
        )
        self.assertEqual(revoke_res.status_code, status.HTTP_200_OK)
        self.pending_user.refresh_from_db()
        self.assertFalse(self.pending_user.is_staff)

        # Assigning an RBAC role automatically enables is_staff
        assign_res = self.client.post(
            "/api/auth/rbac/user-roles/",
            {"user": self.pending_user.id, "role": self.role.id},
            format="json",
        )
        self.assertEqual(assign_res.status_code, status.HTTP_201_CREATED)
        self.pending_user.refresh_from_db()
        self.assertTrue(self.pending_user.is_staff)

    @patch("apps.accounts.views.verify_google_id_token")
    def test_google_quick_login_customer_and_admin(self, mock_verify):
        mock_verify.return_value = {
            "email": "gmail.buyer@gmail.com",
            "first_name": "Gmail",
            "last_name": "Buyer",
        }
        cust_res = self.client.post(
            "/api/auth/google/",
            {"credential": "fake-google-jwt"},
            format="json",
        )
        self.assertEqual(cust_res.status_code, status.HTTP_200_OK)
        self.assertTrue(cust_res.data["is_new_account"])
        self.assertIn("access", cust_res.data)
        self.assertTrue(
            Customer.objects.filter(email="gmail.buyer@gmail.com").exists()
        )

        # Admin Google signup starts as pending approval (is_staff=False)
        mock_verify.return_value = {
            "email": "gmail.staff@gmail.com",
            "first_name": "Gmail",
            "last_name": "Staff",
        }
        admin_res = self.client.post(
            "/api/auth/admin/google/",
            {"credential": "fake-google-jwt"},
            format="json",
        )
        self.assertEqual(admin_res.status_code, status.HTTP_202_ACCEPTED)
        self.assertEqual(admin_res.data["status"], "pending_approval")

        # Approve staff access and sign in again via Google
        staff_user = User.objects.get(email="gmail.staff@gmail.com")
        staff_user.is_staff = True
        staff_user.save(update_fields=["is_staff"])

        admin_res_2 = self.client.post(
            "/api/auth/admin/google/",
            {"credential": "fake-google-jwt"},
            format="json",
        )
        self.assertEqual(admin_res_2.status_code, status.HTTP_200_OK)
        self.assertIn("access", admin_res_2.data)

    def test_forgot_password_email_code_verification_customer_and_admin(self):
        Customer.objects.create_user(
            email="reset.buyer@gmail.com",
            password="OldPassword123!",
            first_name="Reset",
            last_name="Buyer",
        )

        # Customer request code
        req_res = self.client.post(
            "/api/auth/forgot-password/request/",
            {"email": "reset.buyer@gmail.com"},
            format="json",
        )
        self.assertEqual(req_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        code = PasswordResetCode.objects.get(
            account_type="customer", email="reset.buyer@gmail.com", is_used=False
        ).code

        # Wrong code fails
        bad_verify = self.client.post(
            "/api/auth/forgot-password/verify/",
            {"email": "reset.buyer@gmail.com", "code": "000000"},
            format="json",
        )
        self.assertEqual(bad_verify.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid code verifies
        good_verify = self.client.post(
            "/api/auth/forgot-password/verify/",
            {"email": "reset.buyer@gmail.com", "code": code},
            format="json",
        )
        self.assertEqual(good_verify.status_code, status.HTTP_200_OK)

        # Reset password
        reset_res = self.client.post(
            "/api/auth/forgot-password/reset/",
            {
                "email": "reset.buyer@gmail.com",
                "code": code,
                "new_password": "NewStrongPassword123!",
                "new_password_confirm": "NewStrongPassword123!",
            },
            format="json",
        )
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)

        # Customer can now log in with new password
        login_res = self.client.post(
            "/api/auth/login/",
            {"email": "reset.buyer@gmail.com", "password": "NewStrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)

        # Admin forgot password flow
        admin_req = self.client.post(
            "/api/auth/admin/forgot-password/request/",
            {"email": "super@example.com"},
            format="json",
        )
        self.assertEqual(admin_req.status_code, status.HTTP_200_OK)
        admin_code = PasswordResetCode.objects.get(
            account_type="admin", email="super@example.com", is_used=False
        ).code
        admin_verify = self.client.post(
            "/api/auth/admin/forgot-password/verify/",
            {"email": "super@example.com", "code": admin_code},
            format="json",
        )
        self.assertEqual(admin_verify.status_code, status.HTTP_200_OK)
        admin_reset = self.client.post(
            "/api/auth/admin/forgot-password/reset/",
            {
                "email": "super@example.com",
                "code": admin_code,
                "new_password": "NewAdminPassword123!",
                "new_password_confirm": "NewAdminPassword123!",
            },
            format="json",
        )
        self.assertEqual(admin_reset.status_code, status.HTTP_200_OK)
