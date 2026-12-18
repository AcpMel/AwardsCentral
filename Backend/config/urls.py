
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.views.static import serve

urlpatterns = [
    path("admin/", admin.site.urls),

    # Authentication APIs
    path("api/auth/", include("apps.accounts.urls")),

    # Product, Category, and Sales APIs
    path("api/", include("apps.products.urls")),

    # Customizations APIs
    path("api/customizations/", include("apps.customizations.urls")),

    # Orders, HitPay Payments, Artists & Appointments APIs
    path("api/orders/", include("apps.orders.urls")),

    # Always serve media files (supports local & cloudflared tunnel)
    re_path(
        r"^media/(?P<path>.*)$",
        serve,
        {"document_root": settings.MEDIA_ROOT},
    ),
]
