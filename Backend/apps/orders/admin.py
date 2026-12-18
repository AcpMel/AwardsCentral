from django.contrib import admin

from .models import Artist, ArtistAppointment, Order, OrderItem, Payment


@admin.register(Artist)
class ArtistAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "email", "specialty", "is_active", "created_at")
    search_fields = ("name", "email", "specialty")
    list_filter = ("is_active",)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("product", "product_name", "unit_price", "quantity", "line_total")


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    readonly_fields = (
        "provider",
        "reference_number",
        "hitpay_payment_request_id",
        "amount",
        "status",
        "payment_method",
        "paid_at",
    )


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "order_number",
        "customer",
        "total_amount",
        "payment_status",
        "validation_status",
        "status",
        "preferred_deadline",
        "created_at",
    )
    list_filter = ("payment_status", "validation_status", "status", "created_at")
    search_fields = ("order_number", "customer__email", "customer_name", "customer_email")
    inlines = [OrderItemInline, PaymentInline]


@admin.register(ArtistAppointment)
class ArtistAppointmentAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "project_title",
        "order",
        "customer",
        "preferred_date",
        "preferred_time_slot",
        "assigned_artist",
        "status",
    )
    list_filter = ("status", "meeting_type", "preferred_date")
    search_fields = ("project_title", "order__order_number", "customer__email")
