
from django.contrib import admin

from .models import ProductCustomization


@admin.register(ProductCustomization)
class ProductCustomizationAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "customization_name",
        "product",
        "customer",
        "created_by",
        "status",
        "created_at",
        "updated_at",
    )

    list_filter = (
        "status",
        "created_at",
        "updated_at",
    )

    search_fields = (
        "customization_name",
        "customer__email",
        "customer__first_name",
        "customer__last_name",
        "created_by__email",
        "product__product_name",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    ordering = (
        "-created_at",
    )

    list_per_page = 20
