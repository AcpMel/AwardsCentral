from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.customer_authentication import CustomerJWTAuthentication
from apps.orders.models import Order, OrderItem

from .models import ProductCustomization
from .serializers import ProductCustomizationSerializer


class ProductCustomizationViewSet(viewsets.ModelViewSet):
    serializer_class = ProductCustomizationSerializer
    authentication_classes = [CustomerJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_scope = "customizations"

    parser_classes = [
        MultiPartParser,
        FormParser,
        JSONParser,
    ]

    def get_queryset(self):
        return (
            ProductCustomization.objects
            .filter(customer=self.request.user)
            .select_related("product", "order_item", "order_item__order")
        )

    def _resolve_paid_order_item(self, customer, product, order_item=None):
        if order_item is not None:
            if (
                order_item.order.customer_id != customer.id
                or order_item.order.payment_status != Order.PaymentStatus.COMPLETED
                or order_item.product_id != product.id
            ):
                raise PermissionDenied(
                    "Product customization is only available after payment is completed."
                )
            return order_item

        paid_item = (
            OrderItem.objects
            .filter(
                order__customer=customer,
                order__payment_status=Order.PaymentStatus.COMPLETED,
                product=product,
            )
            .select_related("order")
            .order_by("-order__paid_at", "-id")
            .first()
        )

        if not paid_item:
            raise PermissionDenied(
                "Product customization can be accessed only after completing payment for this product."
            )

        return paid_item

    def perform_create(self, serializer):
        product = serializer.validated_data["product"]
        order_item = serializer.validated_data.get("order_item")
        resolved_item = self._resolve_paid_order_item(
            self.request.user,
            product,
            order_item=order_item,
        )
        serializer.save(
            customer=self.request.user,
            order_item=resolved_item,
        )

    def perform_update(self, serializer):
        instance = self.get_object()
        product = serializer.validated_data.get("product", instance.product)
        order_item = serializer.validated_data.get("order_item", instance.order_item)
        resolved_item = self._resolve_paid_order_item(
            self.request.user,
            product,
            order_item=order_item,
        )
        serializer.save(order_item=resolved_item)

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        customization = self.get_object()

        self._resolve_paid_order_item(
            request.user,
            customization.product,
            order_item=customization.order_item,
        )

        customization.status = (
            ProductCustomization.CustomizationStatus.SUBMITTED
        )
        customization.save(update_fields=["status", "updated_at"])

        serializer = self.get_serializer(customization)

        return Response(
            {
                "message": "Customization submitted successfully.",
                "customization": serializer.data,
            },
            status=status.HTTP_200_OK,
        )
