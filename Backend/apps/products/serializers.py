
from django.db import transaction
from rest_framework import serializers
from rest_framework.utils import html

from .models import (
    Product,
    ProductCategory,
    ProductImage,
    ProductSale,
)



class ProductCategorySerializer(serializers.ModelSerializer):
    children = serializers.SerializerMethodField()

    class Meta:
        model = ProductCategory
        fields = [
            "id",
            "category_name",
            "slug",
            "description",
            "category_image",
            "category_video",
            "parent",
            "children",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "slug",
            "created_at",
        ]

    def get_children(self, obj):
        children = obj.children.all().order_by("category_name")

        return ProductCategorySerializer(
            children,
            many=True,
            context=self.context,
        ).data

    def validate_category_image(self, value):
        if value:
            allowed_types = [
                "image/jpeg",
                "image/png",
                "image/webp",
            ]

            if value.content_type not in allowed_types:
                raise serializers.ValidationError(
                    "Only JPG, PNG, and WEBP images are allowed."
                )

        return value

    def validate_category_video(self, value):
        if value:
            extension = value.name.lower().rsplit(".", 1)[-1]

            if extension not in ["mp4", "webm", "mov"]:
                raise serializers.ValidationError(
                    "Only MP4, WEBM, and MOV videos are allowed."
                )

        return value

    def validate_parent(self, value):
        if not value:
            return value

        if self.instance and value.pk == self.instance.pk:
            raise serializers.ValidationError(
                "A category cannot be its own parent."
            )

        if self.instance:
            current = value

            while current:
                if current.pk == self.instance.pk:
                    raise serializers.ValidationError(
                        "A category cannot be moved under its own descendant."
                    )

                current = current.parent

        return value



class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = [
            "id",
            "image",
            "order",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
        ]


class MultipleImageUploadField(serializers.ListField):
    """
    Supports multiple files submitted using the same multipart field name.
    """

    child = serializers.ImageField(
        allow_empty_file=False,
    )

    required = False
    write_only = True
    max_length = 5

    def get_value(self, dictionary):
        if html.is_html_input(dictionary):
            files = dictionary.getlist(self.field_name)

            if files:
                return files

        return super().get_value(dictionary)


class ProductSerializer(serializers.ModelSerializer):
    categories = ProductCategorySerializer(
        many=True,
        read_only=True,
    )

    category_ids = serializers.PrimaryKeyRelatedField(
        queryset=ProductCategory.objects.all(),
        many=True,
        source="categories",
        write_only=True,
        required=False,
    )

    # Corrected: ProductImage uses related_name="images".
    product_images = ProductImageSerializer(
        source="images",
        many=True,
        read_only=True,
    )

    product_images_upload = MultipleImageUploadField(
        required=False,
    )

    delete_product_image_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        write_only=True,
    )

    class Meta:
        model = Product
        fields = [
            "id",
            "product_name",
            "product_description",
            "stocks",
            "meta_description",
            "product_image",
            "product_images",
            "product_images_upload",
            "delete_product_image_ids",
            "product_glb",
            "product_video",
            "price",
            "product_type",
            "categories",
            "category_ids",
            "is_import",
            "is_best_seller",
            "is_customizable",
            "is_deleted",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "is_deleted",
            "created_at",
            "updated_at",
        ]

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError(
                "Price cannot be negative."
            )

        return value

    def validate_product_glb(self, value):
        if value:
            extension = value.name.lower().rsplit(".", 1)[-1]

            if extension != "glb":
                raise serializers.ValidationError(
                    "Only GLB files are allowed."
                )

        return value

    def validate_product_video(self, value):
        if value:
            extension = value.name.lower().rsplit(".", 1)[-1]

            if extension not in ["mp4", "webm", "mov"]:
                raise serializers.ValidationError(
                    "Only MP4, WEBM, and MOV videos are allowed."
                )

        return value

    def validate_product_image(self, value):
        if value:
            allowed_types = [
                "image/jpeg",
                "image/png",
                "image/webp",
            ]

            if value.content_type not in allowed_types:
                raise serializers.ValidationError(
                    "Only JPG, PNG, and WEBP images are allowed."
                )

        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)

        uploaded_images = attrs.get(
            "product_images_upload",
            [],
        )

        delete_ids = attrs.get(
            "delete_product_image_ids",
            [],
        )

        if len(uploaded_images) > 5:
            raise serializers.ValidationError({
                "product_images_upload": (
                    "You can upload a maximum of 5 gallery images."
                )
            })

        if self.instance:
            existing_images = self.instance.images.count()

            images_to_delete = self.instance.images.filter(
                id__in=delete_ids
            ).count()

            remaining_images = existing_images - images_to_delete

            if remaining_images + len(uploaded_images) > 5:
                raise serializers.ValidationError({
                    "product_images_upload": (
                        "A product can have a maximum of 5 gallery images."
                    )
                })

            invalid_ids = set(delete_ids) - set(
                self.instance.images.filter(
                    id__in=delete_ids
                ).values_list("id", flat=True)
            )

            if invalid_ids:
                raise serializers.ValidationError({
                    "delete_product_image_ids": (
                        "One or more image IDs do not belong to this product."
                    )
                })

        elif delete_ids:
            raise serializers.ValidationError({
                "delete_product_image_ids": (
                    "Images cannot be deleted when creating a product."
                )
            })

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        uploaded_images = validated_data.pop(
            "product_images_upload",
            [],
        )

        validated_data.pop(
            "delete_product_image_ids",
            None,
        )

        product = super().create(validated_data)

        for index, image in enumerate(uploaded_images):
            ProductImage.objects.create(
                product=product,
                image=image,
                order=index,
            )

        # Use the first gallery image as the primary image
        # if no primary image was uploaded.
        if not product.product_image:
            first_image = product.images.first()

            if first_image:
                product.product_image = first_image.image
                product.save(update_fields=["product_image"])

        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        uploaded_images = validated_data.pop(
            "product_images_upload",
            [],
        )

        delete_ids = validated_data.pop(
            "delete_product_image_ids",
            [],
        )

        product = super().update(
            instance,
            validated_data,
        )

        if delete_ids:
            product.images.filter(
                id__in=delete_ids
            ).delete()

        existing_order = (
            product.images.order_by("-order")
            .values_list("order", flat=True)
            .first()
        )

        next_order = (
            existing_order + 1
            if existing_order is not None
            else 0
        )

        for index, image in enumerate(uploaded_images):
            ProductImage.objects.create(
                product=product,
                image=image,
                order=next_order + index,
            )

        if not product.product_image:
            first_image = product.images.first()

            if first_image:
                product.product_image = first_image.image
                product.save(update_fields=["product_image"])

        return product


class ProductSaleSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(
        source="product.product_name",
        read_only=True,
    )

    class Meta:
        model = ProductSale
        fields = [
            "id",
            "product",
            "product_name",
            "quantity",
            "status",
            "sold_at",
        ]

        read_only_fields = [
            "id",
            "sold_at",
        ]


class ProductMovementSerializer(ProductSerializer):
    units_sold = serializers.IntegerField(
        read_only=True,
    )

    movement_status = serializers.CharField(
        read_only=True,
    )

    sales_period_days = serializers.IntegerField(
        read_only=True,
    )
