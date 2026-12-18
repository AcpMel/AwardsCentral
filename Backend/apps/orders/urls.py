from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminAppointmentViewSet,
    AdminArtistViewSet,
    AdminCustomerViewSet,
    AdminOrderViewSet,
    CheckoutCreateView,
    CustomerArtistAppointmentViewSet,
    CustomerOrderViewSet,
    CustomizationAccessView,
    HitPayVerifyView,
    HitPayWebhookView,
)

router = DefaultRouter()
router.register(r"my-orders", CustomerOrderViewSet, basename="customer-orders")
router.register(
    r"appointments",
    CustomerArtistAppointmentViewSet,
    basename="customer-appointments",
)
router.register(r"admin/orders", AdminOrderViewSet, basename="admin-orders")
router.register(
    r"admin/appointments",
    AdminAppointmentViewSet,
    basename="admin-appointments",
)
router.register(r"admin/artists", AdminArtistViewSet, basename="admin-artists")
router.register(r"admin/customers", AdminCustomerViewSet, basename="admin-customers")

urlpatterns = [
    path("checkout/", CheckoutCreateView.as_view(), name="orders-checkout"),
    path("hitpay/verify/", HitPayVerifyView.as_view(), name="hitpay-verify"),
    path("hitpay/webhook/", HitPayWebhookView.as_view(), name="hitpay-webhook"),
    path(
        "customization-access/",
        CustomizationAccessView.as_view(),
        name="customization-access",
    ),
    path("", include(router.urls)),
]
