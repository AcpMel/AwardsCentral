
from datetime import timedelta
from statistics import median

from django.db import transaction
from django.db.models import Count, Sum, Q, Value
from django.db.models.deletion import ProtectedError
from django.db.models.functions import Coalesce
from django.utils import timezone
from django.shortcuts import get_object_or_404

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.permissions import (
    BasePermission,
    IsAdminUser,
    SAFE_METHODS,
)

from apps.accounts.rbac_permissions import user_has_permission
from apps.accounts.audit import log_admin_action

from .models import Product, ProductSale, ProductCategory
from .serializers import (
    ProductSerializer,
    ProductSaleSerializer,
    ProductMovementSerializer,
    ProductCategorySerializer,
)

# Custom authentication:
# Admin tokens are authenticated normally.
# Customer tokens are treated as anonymous for public browsing.
from .authentication import ProductAdminJWTAuthentication


SALES_PERIOD_DAYS = 30


# ==========================================
# RBAC ACTION PERMISSION
# ==========================================

class ProductRBACPermission(BasePermission):
    """
    Checks permissions based on the current ViewSet action.

    Anonymous visitors can access explicitly public read-only actions.

    Authenticated users must have the corresponding RBAC permission.

    Superusers have unrestricted access.
    """

    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):

        user = request.user
        action_name = getattr(view, "action", None)

        # ==========================================
        # PUBLIC ACTIONS
        # ==========================================

        public_actions = getattr(
            view,
            "rbac_public_actions",
            [],
        )

        if not user or not user.is_authenticated:

            return (
                action_name in public_actions
                and request.method in SAFE_METHODS
            )

        # ==========================================
        # SUPERUSER ACCESS
        # ==========================================

        if user.is_superuser:
            return True

        # ==========================================
        # GET REQUIRED PERMISSION
        # ==========================================

        action_permissions = getattr(
            view,
            "rbac_action_permissions",
            {},
        )

        required_permission = action_permissions.get(
            action_name
        )

        # Deny actions without configured permissions.
        if not required_permission:
            return False

        # ==========================================
        # CHECK USER RBAC PERMISSION
        # ==========================================

        return user_has_permission(
            user,
            required_permission,
        )


# ==========================================
# PRODUCT CATEGORY VIEWSET
# ==========================================

class ProductCategoryViewSet(viewsets.ModelViewSet):

    queryset = ProductCategory.objects.select_related(
        "parent"
    ).prefetch_related(
        "children"
    ).all()

    serializer_class = ProductCategorySerializer

    authentication_classes = [
        ProductAdminJWTAuthentication
    ]

    permission_classes = [
        ProductRBACPermission
    ]

    # Anonymous visitors can view categories.
    rbac_public_actions = [
        "list",
        "retrieve",
        "tree",
    ]

    # RBAC permissions.
    rbac_action_permissions = {
        "list": "categories.view",
        "retrieve": "categories.view",
        "tree": "categories.view",

        "create": "categories.add",

        "update": "categories.edit",
        "partial_update": "categories.edit",

        "destroy": "categories.delete",
    }

    filter_backends = [
        SearchFilter,
        OrderingFilter,
    ]

    search_fields = [
        "category_name",
        "description",
        "parent__category_name",
    ]

    ordering_fields = [
        "category_name",
        "created_at",
    ]

    ordering = ["category_name"]

    def perform_create(self, serializer):
        category = serializer.save()
        log_admin_action(
            self.request,
            action="category_created",
            object_type="product_category",
            object_id=category.pk,
            details={
                "name": category.category_name,
                "slug": category.slug,
                "description": category.description,
                "parent_id": category.parent_id,
                "image": category.category_image.name if category.category_image else "",
                "video": category.category_video.name if category.category_video else "",
            },
        )

    def perform_update(self, serializer):
        category = serializer.instance
        before = {
            "name": category.category_name,
            "slug": category.slug,
            "description": category.description,
            "parent_id": category.parent_id,
            "image": category.category_image.name if category.category_image else "",
            "video": category.category_video.name if category.category_video else "",
        }
        category = serializer.save()
        after = {
            "name": category.category_name,
            "slug": category.slug,
            "description": category.description,
            "parent_id": category.parent_id,
            "image": category.category_image.name if category.category_image else "",
            "video": category.category_video.name if category.category_video else "",
        }
        changes = {key: {"old": before[key], "new": after[key]}
                   for key in before if before[key] != after[key]}
        log_admin_action(
            self.request, action="category_updated",
            object_type="product_category", object_id=category.pk,
            details={"name": category.category_name, "changes": changes},
        )

    def get_queryset(self):

        queryset = ProductCategory.objects.select_related(
            "parent"
        ).prefetch_related(
            "children"
        )

        # ==========================================
        # MAIN CATEGORIES ONLY
        # ==========================================

        main_only = self.request.query_params.get(
            "main_only"
        )

        if main_only and main_only.lower() == "true":

            queryset = queryset.filter(
                parent__isnull=True
            )

        # ==========================================
        # FILTER BY PARENT CATEGORY
        # ==========================================

        parent_id = self.request.query_params.get(
            "parent"
        )

        if parent_id is not None:

            if parent_id.lower() == "null":

                queryset = queryset.filter(
                    parent__isnull=True
                )

            else:

                queryset = queryset.filter(
                    parent_id=parent_id
                )

        return queryset

    # ==========================================
    # CATEGORY TREE
    # ==========================================

    @action(
        detail=False,
        methods=["get"],
        url_path="tree",
    )
    def tree(self, request):

        categories = (
            ProductCategory.objects.filter(parent__isnull=True)
            .prefetch_related(
                "children",
                "children__children",
                "children__children__children",
            )
            .order_by("category_name")
        )

        serializer = self.get_serializer(
            categories,
            many=True,
        )

        return Response(serializer.data)

    # ==========================================
    # DELETE CATEGORY AND ALL DESCENDANTS
    # ==========================================

    def destroy(self, request, *args, **kwargs):

        instance = self.get_object()
        category_name = instance.category_name
        category_ids_for_audit = []

        def collect_categories_postorder(category):

            category_ids = []

            children = ProductCategory.objects.filter(
                parent_id=category.id
            ).order_by(
                "id"
            )

            for child in children:

                category_ids.extend(
                    collect_categories_postorder(child)
                )

            category_ids.append(category.id)

            return category_ids

        try:

            with transaction.atomic():

                category_ids = collect_categories_postorder(
                    instance
                )
                category_ids_for_audit = category_ids

                deleted_count = 0

                # Delete descendants before their parents.
                for category_id in category_ids:

                    count, details = (
                        ProductCategory.objects.filter(
                            id=category_id
                        ).delete()
                    )

                    deleted_count += count

                log_admin_action(
                    request, action="category_deleted",
                    object_type="product_category", object_id=instance.pk,
                    details={"name": category_name,
                             "deleted_category_ids": category_ids_for_audit,
                             "deleted_categories": len(category_ids_for_audit)},
                )

            return Response(
                {
                    "detail": (
                        f'"{category_name}" and all its '
                        "subcategories were deleted successfully."
                    ),
                    "deleted_categories": len(category_ids),
                    "deleted_category_ids": category_ids,
                    "total_deleted_records": deleted_count,
                },
                status=status.HTTP_200_OK,
            )

        except ProtectedError as error:

            protected_records = []

            for obj in error.protected_objects:

                protected_records.append({
                    "model": obj._meta.label,
                    "id": obj.pk,
                    "record": str(obj),
                })

            return Response(
                {
                    "detail": (
                        f'Cannot delete "{category_name}" because '
                        "another protected relationship references it."
                    ),
                    "protected_records": protected_records,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )


# ==========================================
# PRODUCT VIEWSET
# ==========================================

class ProductViewSet(viewsets.ModelViewSet):

    queryset = Product.objects.all()

    serializer_class = ProductSerializer

    authentication_classes = [
        ProductAdminJWTAuthentication
    ]

    permission_classes = [
        ProductRBACPermission
    ]

    # Anonymous visitors can view storefront products.
    rbac_public_actions = [
        "list",
        "retrieve",
        "best_sellers",
    ]

    # RBAC permissions.
    rbac_action_permissions = {
        "list": "products.view",
        "retrieve": "products.view",
        "admin_stats": "products.view",

        "create": "products.add",

        "update": "products.edit",
        "partial_update": "products.edit",

        "destroy": "products.delete",

        "deleted": "products.restore",
        "restore": "products.restore",

        "movement": "products.view",
        "best_sellers": "products.view",
    }

    filter_backends = [
        SearchFilter,
        OrderingFilter,
    ]

    search_fields = [
        "product_name",
        "product_description",
        "product_type",
        "categories__category_name",
    ]

    ordering_fields = [
        "price",
        "created_at",
        "product_name",
        "stocks",
    ]

    ordering = ["-created_at"]

    @action(detail=False, methods=["get"], url_path="admin-stats")
    def admin_stats(self, request):
        stats = Product.objects.filter(is_deleted=False).aggregate(
            total_products=Count("id"),
            total_stocks=Coalesce(Sum("stocks"), Value(0)),
            best_sellers=Count("id", filter=Q(is_best_seller=True)),
            low_stock_products=Count(
                "id", filter=Q(stocks__gt=0, stocks__lte=5)
            ),
            out_of_stock_products=Count("id", filter=Q(stocks__lte=0)),
        )
        return Response(stats)

    def _product_audit_values(self, product):
        return {
            "name": product.product_name,
            "description": product.product_description,
            "meta_description": product.meta_description,
            "type": product.product_type,
            "price": str(product.price),
            "stocks": product.stocks,
            "is_import": product.is_import,
            "is_best_seller": product.is_best_seller,
            "is_customizable": product.is_customizable,
            "categories": sorted(product.categories.values_list("category_name", flat=True)),
            "image": product.product_image.name if product.product_image else "",
            "video": product.product_video.name if product.product_video else "",
            "model": product.product_glb.name if product.product_glb else "",
            "gallery_images": list(product.images.order_by("order", "id").values_list("image", flat=True)),
        }

    def perform_create(self, serializer):
        product = serializer.save()
        log_admin_action(
            self.request, action="product_created", object_type="product",
            object_id=product.pk, details=self._product_audit_values(product),
        )

    def perform_update(self, serializer):
        before = self._product_audit_values(serializer.instance)
        product = serializer.save()
        after = self._product_audit_values(product)
        changes = {key: {"old": before[key], "new": after[key]}
                   for key in before if before[key] != after[key]}
        log_admin_action(
            self.request, action="product_updated", object_type="product",
            object_id=product.pk,
            details={"name": product.product_name, "changes": changes},
        )

    def get_queryset(self):

        if self.action == "deleted":

            queryset = Product.objects.filter(
                is_deleted=True
            )

        else:

            queryset = Product.objects.filter(
                is_deleted=False
            )

        queryset = queryset.prefetch_related(
            "categories",
            "images",
        )

        product_type = self.request.query_params.get(
            "product_type"
        )

        is_import = self.request.query_params.get(
            "is_import"
        )

        category = self.request.query_params.get(
            "category"
        )

        category_id = self.request.query_params.get(
            "category_id"
        )

        # ==========================================
        # PRODUCT TYPE FILTER
        # ==========================================

        if product_type:

            queryset = queryset.filter(
                product_type__iexact=product_type
            )

        # ==========================================
        # IMPORT FILTER
        # ==========================================

        if is_import is not None:

            queryset = queryset.filter(
                is_import=is_import.lower() == "true"
            )

        # ==========================================
        # CATEGORY FILTER INCLUDING DESCENDANTS
        # ==========================================

        if category or category_id:

            selected_category = None

            if category:

                selected_category = ProductCategory.objects.filter(
                    slug__iexact=category
                ).first()

            elif category_id:

                selected_category = ProductCategory.objects.filter(
                    id=category_id
                ).first()

            if selected_category:

                category_ids = [
                    selected_category.id
                ]

                parent_ids = [
                    selected_category.id
                ]

                while parent_ids:

                    child_ids = list(
                        ProductCategory.objects.filter(
                            parent_id__in=parent_ids
                        ).values_list(
                            "id",
                            flat=True,
                        )
                    )

                    category_ids.extend(child_ids)
                    parent_ids = child_ids

                queryset = queryset.filter(
                    categories__id__in=category_ids
                )

            else:

                queryset = queryset.none()

        # ==========================================
        # STOCK FILTER
        # ==========================================

        stock_filter = self.request.query_params.get(
            "stock_filter"
        )

        if stock_filter == "in-stock":

            queryset = queryset.filter(
                stocks__gt=5
            )

        elif stock_filter == "out-of-stock":

            queryset = queryset.filter(
                stocks=0
            )

        elif stock_filter == "low-stock":

            queryset = queryset.filter(
                stocks__gt=0,
                stocks__lte=5,
            )

        return queryset.distinct()

    # ==========================================
    # SOFT DELETE PRODUCT
    # ==========================================

    def destroy(self, request, *args, **kwargs):

        product = self.get_object()

        product.is_deleted = True

        product.save(
            update_fields=[
                "is_deleted",
                "updated_at",
            ]
        )
        log_admin_action(
            request, action="product_deleted", object_type="product",
            object_id=product.pk, details={"name": product.product_name},
        )

        return Response(
            {
                "detail": (
                    "Product successfully moved to deleted products."
                ),
                "product_id": product.id,
            },
            status=status.HTTP_200_OK,
        )

    # ==========================================
    # DELETED PRODUCTS
    # ==========================================

    @action(
        detail=False,
        methods=["get"],
        url_path="deleted",
    )
    def deleted(self, request):

        queryset = self.filter_queryset(
            self.get_queryset()
        )

        page = self.paginate_queryset(
            queryset
        )

        if page is not None:

            serializer = self.get_serializer(
                page,
                many=True,
                context={"request": request},
            )

            return self.get_paginated_response(
                serializer.data
            )

        serializer = self.get_serializer(
            queryset,
            many=True,
            context={"request": request},
        )

        return Response(serializer.data)

    # ==========================================
    # RESTORE PRODUCT
    # ==========================================

    @action(
        detail=True,
        methods=["post"],
        url_path="restore",
    )
    def restore(self, request, pk=None):

        product = get_object_or_404(
            Product.objects.prefetch_related(
                "categories"
            ),
            pk=pk,
            is_deleted=True,
        )

        product.is_deleted = False

        product.save(
            update_fields=[
                "is_deleted",
                "updated_at",
            ]
        )
        log_admin_action(
            request, action="product_restored", object_type="product",
            object_id=product.pk, details={"name": product.product_name},
        )

        serializer = self.get_serializer(
            product,
            context={"request": request},
        )

        return Response(
            {
                "detail": "Product successfully restored.",
                "product": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    # ==========================================
    # PRODUCT MOVEMENT
    # ==========================================

    def get_products_with_movement(self):

        cutoff_date = timezone.now() - timedelta(
            days=SALES_PERIOD_DAYS
        )

        products = list(
            Product.objects.filter(
                is_deleted=False
            ).prefetch_related(
                "categories"
            ).annotate(
                units_sold=Coalesce(
                    Sum(
                        "sales__quantity",
                        filter=Q(
                            sales__status=ProductSale.SaleStatus.CONFIRMED,
                            sales__sold_at__gte=cutoff_date,
                        ),
                    ),
                    Value(0),
                )
            )
        )

        sold_quantities = [
            product.units_sold
            for product in products
            if product.units_sold > 0
        ]

        sales_median = (
            median(sold_quantities)
            if sold_quantities
            else 0
        )

        for product in products:

            if product.units_sold == 0:

                movement = "Non-Moving"

            elif product.units_sold >= sales_median:

                movement = "Fast-Moving"

            else:

                movement = "Slow-Moving"

            product.movement_status = movement
            product.sales_period_days = SALES_PERIOD_DAYS

        return products

    @action(
        detail=False,
        methods=["get"],
        url_path="movement",
    )
    def movement(self, request):

        products = self.get_products_with_movement()

        movement_status = request.query_params.get(
            "movement_status"
        )

        if movement_status:

            products = [
                product
                for product in products
                if product.movement_status.lower()
                == movement_status.lower()
            ]

        serializer = ProductMovementSerializer(
            products,
            many=True,
            context={"request": request},
        )

        return Response(serializer.data)

    # ==========================================
    # BEST SELLERS
    # ==========================================

    @action(
        detail=False,
        methods=["get"],
        url_path="best-sellers",
    )
    def best_sellers(self, request):

        products = self.get_queryset().filter(
            is_best_seller=True
        ).order_by(
            "-created_at"
        )

        limit = request.query_params.get(
            "limit",
            "6",
        )

        try:

            limit = max(
                1,
                min(int(limit), 50),
            )

        except (ValueError, TypeError):

            limit = 6

        products = products[:limit]

        serializer = self.get_serializer(
            products,
            many=True,
            context={"request": request},
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )


# ==========================================
# PRODUCT SALES VIEWSET
# ==========================================

class ProductSaleViewSet(viewsets.ModelViewSet):

    queryset = ProductSale.objects.select_related(
        "product"
    ).all()

    serializer_class = ProductSaleSerializer

    # Preserve the existing staff-only sales access.
    permission_classes = [
        IsAdminUser
    ]

    http_method_names = [
        "get",
        "post",
        "patch",
        "head",
        "options",
    ]
