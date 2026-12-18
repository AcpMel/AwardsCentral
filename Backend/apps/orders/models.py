import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


def generate_order_number():
    date_part = timezone.now().strftime("%Y%m%d")
    random_part = uuid.uuid4().hex[:6].upper()
    return f"ACP-{date_part}-{random_part}"


def generate_receipt_number():
    date_part = timezone.now().strftime("%Y%m%d")
    random_part = uuid.uuid4().hex[:6].upper()
    return f"RCP-{date_part}-{random_part}"


class Artist(models.Model):
    """Directory of in-house or partner artists assignable to customization appointments."""

    name = models.CharField(max_length=150)
    email = models.EmailField(unique=True, max_length=255)
    phone_number = models.CharField(max_length=30, blank=True, default="")
    specialty = models.CharField(max_length=150, blank=True, default="")
    bio = models.TextField(blank=True, default="")
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="artist_profile",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "order_artists"
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.email})"


class Order(models.Model):
    class OrderStatus(models.TextChoices):
        PENDING_PAYMENT = "pending_payment", "Pending Payment"
        PAID = "paid", "Paid - Pending Validation"
        VALIDATED = "validated", "Validated"
        IN_PRODUCTION = "in_production", "In Production"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"
        PAYMENT_FAILED = "payment_failed", "Payment Failed"

    class PaymentStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"

    class ValidationStatus(models.TextChoices):
        PENDING = "pending", "Pending Validation"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    order_number = models.CharField(
        max_length=32,
        unique=True,
        db_index=True,
        default=generate_order_number,
    )
    idempotency_key = models.CharField(
        max_length=100,
        unique=True,
        null=True,
        blank=True,
        db_index=True,
    )
    customer = models.ForeignKey(
        "accounts.Customer",
        on_delete=models.PROTECT,
        related_name="orders",
    )

    status = models.CharField(
        max_length=30,
        choices=OrderStatus.choices,
        default=OrderStatus.PENDING_PAYMENT,
        db_index=True,
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING,
        db_index=True,
    )
    is_quotation = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Indicates that this order was saved as a quotation before payment.",
    )
    validation_status = models.CharField(
        max_length=20,
        choices=ValidationStatus.choices,
        default=ValidationStatus.PENDING,
        db_index=True,
    )

    validation_notes = models.TextField(blank=True, default="")
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="validated_orders",
    )
    validated_at = models.DateTimeField(null=True, blank=True)

    preferred_deadline = models.DateField()
    order_notes = models.TextField(blank=True, default="")

    currency = models.CharField(max_length=10, default="PHP")
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)

    customer_name = models.CharField(max_length=255, blank=True, default="")
    customer_email = models.EmailField(max_length=255, blank=True, default="")
    customer_phone = models.CharField(max_length=30, blank=True, default="")
    shipping_address = models.TextField(blank=True, default="")

    paid_at = models.DateTimeField(null=True, blank=True)
    receipt_number = models.CharField(
        max_length=40,
        unique=True,
        null=True,
        blank=True,
        db_index=True,
    )
    receipt_emailed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "orders"
        ordering = ["-created_at"]

    @property
    def is_paid(self):
        return self.payment_status == self.PaymentStatus.COMPLETED

    def __str__(self):
        return f"{self.order_number} - {self.customer.email}"


class OrderItem(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
    )
    product = models.ForeignKey(
        "products.Product",
        on_delete=models.PROTECT,
        related_name="order_items",
    )
    product_name = models.CharField(max_length=255)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)
    line_total = models.DecimalField(max_digits=12, decimal_places=2)
    is_customizable = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "order_items"
        ordering = ["id"]

    def __str__(self):
        return f"{self.order.order_number} - {self.product_name} x{self.quantity}"


class OrderAttachment(models.Model):
    class AttachmentType(models.TextChoices):
        NAMELIST = "namelist", "Namelist"
        LOGO = "logo", "Logo"

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    attachment_type = models.CharField(
        max_length=20,
        choices=AttachmentType.choices,
        default=AttachmentType.NAMELIST,
    )
    file = models.FileField(upload_to="orders/attachments/%Y/%m/")
    original_name = models.CharField(max_length=255, blank=True, default="")
    file_size = models.PositiveIntegerField(default=0)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "order_attachments"
        ordering = ["id"]

    def __str__(self):
        return f"{self.order.order_number} - {self.attachment_type}: {self.original_name}"


class Payment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        EXPIRED = "expired", "Expired"

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="payments",
    )
    provider = models.CharField(max_length=30, default="hitpay")
    hitpay_payment_request_id = models.CharField(
        max_length=150,
        unique=True,
        null=True,
        blank=True,
    )
    hitpay_payment_id = models.CharField(max_length=150, blank=True, default="")
    reference_number = models.CharField(max_length=100, db_index=True)
    checkout_url = models.URLField(max_length=500, blank=True, default="")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=10, default="PHP")
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    payment_method = models.CharField(max_length=100, blank=True, default="")
    is_simulated = models.BooleanField(default=False)

    raw_request = models.JSONField(default=dict, blank=True)
    raw_response = models.JSONField(default=dict, blank=True)
    webhook_payload = models.JSONField(default=dict, blank=True)

    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "order_payments"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.provider.upper()} {self.reference_number} ({self.status})"


class ArtistAppointment(models.Model):
    class MeetingType(models.TextChoices):
        ONLINE = "online", "Online Consultation"

    class AppointmentStatus(models.TextChoices):
        PENDING_ASSIGNMENT = "pending_assignment", "Pending Artist Assignment"
        ASSIGNED = "assigned", "Artist Assigned"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    customer = models.ForeignKey(
        "accounts.Customer",
        on_delete=models.CASCADE,
        related_name="artist_appointments",
    )
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="appointments",
    )
    order_item = models.ForeignKey(
        OrderItem,
        on_delete=models.CASCADE,
        related_name="appointments",
        null=True,
        blank=True,
    )
    product = models.ForeignKey(
        "products.Product",
        on_delete=models.PROTECT,
        related_name="artist_appointments",
        null=True,
        blank=True,
    )
    customization = models.ForeignKey(
        "customizations.ProductCustomization",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="appointments",
    )

    project_title = models.CharField(max_length=255)
    preferred_date = models.DateField()
    preferred_time_slot = models.CharField(max_length=50)
    meeting_type = models.CharField(
        max_length=20,
        choices=MeetingType.choices,
        default=MeetingType.ONLINE,
    )
    notes = models.TextField(blank=True, default="")

    assigned_artist = models.ForeignKey(
        Artist,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="appointments",
    )
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_artist_appointments",
    )
    assigned_at = models.DateTimeField(null=True, blank=True)

    status = models.CharField(
        max_length=30,
        choices=AppointmentStatus.choices,
        default=AppointmentStatus.PENDING_ASSIGNMENT,
        db_index=True,
    )
    admin_notes = models.TextField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "artist_appointments"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.project_title} ({self.order.order_number})"
