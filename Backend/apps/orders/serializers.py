
import json
from datetime import timedelta
from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers
from rest_framework.fields import empty

from apps.accounts.models import Customer
from apps.customizations.models import ProductCustomization
from apps.products.models import Product
from .models import (
    Artist,
    ArtistAppointment,
    Order,
    OrderAttachment,
    OrderItem,
    Payment,
)


class AdminCustomerSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    orders_count = serializers.IntegerField(read_only=True, default=0)
    paid_orders_count = serializers.IntegerField(read_only=True, default=0)
    total_spent = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
        default=Decimal("0.00"),
    )
    last_order_at = serializers.DateTimeField(read_only=True, default=None)

    class Meta:
        model = Customer
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "phone_number",
            "street_address",
            "barangay",
            "city",
            "province",
            "postal_code",
            "country",
            "is_active",
            "date_joined",
            "orders_count",
            "paid_orders_count",
            "total_spent",
            "last_order_at",
        ]
        read_only_fields = fields

    def get_full_name(self, obj):
        name = f"{obj.first_name} {obj.last_name}".strip()
        return name or obj.email


class ArtistSerializer(serializers.ModelSerializer):
    assigned_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Artist
        fields = [
            "id",
            "name",
            "email",
            "phone_number",
            "specialty",
            "bio",
            "user",
            "is_active",
            "assigned_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "assigned_count",
            "created_at",
            "updated_at",
        ]


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            "id",
            "provider",
            "hitpay_payment_request_id",
            "hitpay_payment_id",
            "reference_number",
            "checkout_url",
            "amount",
            "currency",
            "status",
            "payment_method",
            "is_simulated",
            "paid_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class OrderCustomizationSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductCustomization
        fields = [
            "id",
            "customization_name",
            "design_data",
            "preview_image",
            "logo_file",
            "status",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class ArtistAppointmentSerializer(serializers.ModelSerializer):
    order_id = serializers.PrimaryKeyRelatedField(
        source="order",
        queryset=Order.objects.all(),
        write_only=True,
        required=True,
    )
    artist_details = ArtistSerializer(
        source="assigned_artist",
        read_only=True,
    )
    product_name = serializers.CharField(
        source="product.product_name",
        read_only=True,
        allow_null=True,
        default=None,
    )
    order_number = serializers.CharField(
        source="order.order_number",
        read_only=True,
    )
    order_payment_status = serializers.CharField(
        source="order.payment_status",
        read_only=True,
    )
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.CharField(
        source="customer.email",
        read_only=True,
    )
    assigned_by_email = serializers.CharField(
        source="assigned_by.email",
        read_only=True,
        default=None,
    )
    customization_details = OrderCustomizationSummarySerializer(
        source="customization",
        read_only=True,
    )

    class Meta:
        model = ArtistAppointment
        fields = [
            "id",
            "customer",
            "customer_name",
            "customer_email",
            "order",
            "order_id",
            "order_number",
            "order_payment_status",
            "order_item",
            "product",
            "product_name",
            "customization",
            "customization_details",
            "project_title",
            "preferred_date",
            "preferred_time_slot",
            "meeting_type",
            "notes",
            "assigned_artist",
            "artist_details",
            "assigned_by",
            "assigned_by_email",
            "assigned_at",
            "status",
            "admin_notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "customer",
            "order",
            "order_item",
            "product",
            "assigned_artist",
            "assigned_by",
            "assigned_at",
            "status",
            "admin_notes",
            "created_at",
            "updated_at",
        ]

    def get_customer_name(self, obj):
        full = f"{obj.customer.first_name} {obj.customer.last_name}".strip()
        return full or obj.customer.email

    def validate_meeting_type(self, value):
        if value != ArtistAppointment.MeetingType.ONLINE:
            raise serializers.ValidationError(
                "Only online artist appointments are available."
            )
        return value

    def validate(self, attrs):
        order = attrs.get("order")
        customer = self.context["request"].user
        if order and order.customer_id != customer.id:
            raise serializers.ValidationError(
                {"order_id": "Select one of your own orders."}
            )
        customization = attrs.get("customization")
        if customization and (
            customization.customer_id != customer.id
            or customization.order_item.order_id != order.id
        ):
            raise serializers.ValidationError(
                {"customization": "The customization must belong to the selected order."}
            )
        return attrs

    def validate_preferred_date(self, value):
        ph_today = (timezone.now() + timedelta(hours=8)).date()

        if value < ph_today:
            raise serializers.ValidationError(
                "Preferred appointment date cannot be in the past."
            )

        return value


class OrderItemSerializer(serializers.ModelSerializer):
    order_id = serializers.IntegerField(read_only=True)
    order_appointments = serializers.SerializerMethodField()
    product_image = serializers.SerializerMethodField()
    product_glb = serializers.SerializerMethodField()
    product_type = serializers.CharField(
        source="product.product_type",
        read_only=True,
    )
    customizations = OrderCustomizationSummarySerializer(
        many=True,
        read_only=True,
    )
    appointments = ArtistAppointmentSerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "order_id",
            "product",
            "product_name",
            "product_type",
            "product_image",
            "product_glb",
            "unit_price",
            "quantity",
            "line_total",
            "is_customizable",
            "customizations",
            "appointments",
            "order_appointments",
            "created_at",
        ]
        read_only_fields = fields

    def get_product_image(self, obj):
        if obj.product and obj.product.product_image:
            request = self.context.get("request")
            url = obj.product.product_image.url

            return request.build_absolute_uri(url) if request else url

        return None

    def get_product_glb(self, obj):
        if obj.product and obj.product.product_glb:
            request = self.context.get("request")
            url = obj.product.product_glb.url

            return request.build_absolute_uri(url) if request else url

        return None

    def get_order_appointments(self, obj):
        appointments = obj.order.appointments.all()
        return ArtistAppointmentSerializer(
            appointments,
            many=True,
            context=self.context,
        ).data


class OrderAttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderAttachment
        fields = [
            "id",
            "attachment_type",
            "file",
            "original_name",
            "file_size",
            "uploaded_at",
        ]
        read_only_fields = fields


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    appointments = ArtistAppointmentSerializer(many=True, read_only=True)
    attachments = OrderAttachmentSerializer(many=True, read_only=True)
    latest_payment = serializers.SerializerMethodField()

    validated_by_email = serializers.CharField(
        source="validated_by.email",
        read_only=True,
        default=None,
    )

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "status",
            "payment_status",
            "is_quotation",
            "validation_status",
            "validation_notes",
            "validated_by",
            "validated_by_email",
            "validated_at",
            "preferred_deadline",
            "order_notes",
            "currency",
            "subtotal",
            "total_amount",
            "customer_name",
            "customer_email",
            "customer_phone",
            "shipping_address",
            "paid_at",
            "receipt_number",
            "receipt_emailed_at",
            "created_at",
            "updated_at",
            "items",
            "payments",
            "latest_payment",
            "appointments",
            "attachments",
        ]
        read_only_fields = fields

    def get_latest_payment(self, obj):
        payment = obj.payments.order_by("-created_at").first()

        if not payment:
            return None

        return PaymentSerializer(payment).data


# ============================================================
# CHECKOUT INPUT SERIALIZERS
# ============================================================

class JSONListSerializer(serializers.ListSerializer):
    """
    Allows the items field to accept either:

    1. A normal JSON array:
       [{"product_id": 1, "quantity": 2}]

    2. A JSON string submitted through multipart FormData:
       '[{"product_id": 1, "quantity": 2}]'
    """

    def get_value(self, dictionary):
        value = dictionary.get(self.field_name, empty)

        if value is empty:
            return empty

        if isinstance(value, str):
            try:
                return json.loads(value)
            except (TypeError, ValueError):
                # Let DRF return its normal list validation error.
                return value

        return value


class CheckoutItemInputSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(
        min_value=1,
        max_value=1000,
    )

    class Meta:
        list_serializer_class = JSONListSerializer


class CheckoutSerializer(serializers.Serializer):
    items = CheckoutItemInputSerializer(
        many=True,
        allow_empty=False,
    )

    preferred_deadline = serializers.DateField()
    save_as_quotation = serializers.BooleanField(
        required=False,
        default=False,
    )

    order_notes = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
    )

    customer_name = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255,
    )

    customer_email = serializers.EmailField(
        required=False,
        allow_blank=True,
    )

    customer_phone = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=30,
    )

    shipping_address = serializers.CharField(
        required=False,
        allow_blank=True,
    )

    idempotency_key = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=100,
    )

    def validate_preferred_deadline(self, value):
        ph_today = (timezone.now() + timedelta(hours=8)).date()
        min_deadline = ph_today + timedelta(days=14)

        if value < min_deadline:
            raise serializers.ValidationError(
                "Preferred deadline must be at least 14 days from today."
            )

        return value

    def validate_items(self, items):
        product_ids = [
            item["product_id"]
            for item in items
        ]

        products = {
            product.id: product
            for product in Product.objects.filter(
                id__in=product_ids,
                is_deleted=False,
            )
        }

        resolved = []

        for item in items:
            product = products.get(item["product_id"])

            if not product:
                raise serializers.ValidationError(
                    f"Product #{item['product_id']} is unavailable."
                )

            if product.is_import and (
                product.stocks <= 0
                or item["quantity"] > product.stocks
            ):
                raise serializers.ValidationError(
                    f"{product.product_name} is an imported product "
                    f"currently out of stock (available: {product.stocks}). "
                    "Please contact us to inquire."
                )

            resolved.append(
                {
                    "product": product,
                    "quantity": item["quantity"],
                    "unit_price": Decimal(product.price),
                    "line_total": (
                        Decimal(product.price) * item["quantity"]
                    ),
                }
            )

        return resolved


# ============================================================
# ADMIN ORDER SERIALIZERS
# ============================================================

class AdminOrderValidateSerializer(serializers.Serializer):
    validation_status = serializers.ChoiceField(
        choices=[
            Order.ValidationStatus.APPROVED,
            Order.ValidationStatus.REJECTED,
            Order.ValidationStatus.PENDING,
        ]
    )

    validation_notes = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
    )


class AdminOrderStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=Order.OrderStatus.choices,
    )


class AdminAssignArtistSerializer(serializers.Serializer):
    artist_id = serializers.IntegerField(min_value=1)

    status = serializers.ChoiceField(
        choices=ArtistAppointment.AppointmentStatus.choices,
        required=False,
        default=ArtistAppointment.AppointmentStatus.ASSIGNED,
    )

    admin_notes = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
    )
