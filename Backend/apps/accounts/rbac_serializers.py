
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import (
    Role,
    AccessPermission,
    RolePermission,
    UserRole,
    DataAccessRule,
    AccessAuditLog,
)

User = get_user_model()


class AccessPermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = AccessPermission
        fields = [
            "id",
            "code",
            "name",
            "page",
            "action",
            "description",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class RoleSerializer(serializers.ModelSerializer):
    permissions = AccessPermissionSerializer(many=True, read_only=True)
    permission_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=AccessPermission.objects.all(),
        source="permissions",
        write_only=True,
        required=False,
    )
    user_count = serializers.IntegerField(
        source="users.count",
        read_only=True,
    )

    class Meta:
        model = Role
        fields = [
            "id",
            "name",
            "code",
            "description",
            "is_system",
            "permissions",
            "permission_ids",
            "user_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "is_system",
            "created_at",
            "updated_at",
        ]

    def validate_code(self, value):
        return value.lower().strip()

    def validate(self, attrs):
        if self.instance and self.instance.is_system:
            if "name" in attrs and attrs["name"] != self.instance.name:
                raise serializers.ValidationError(
                    "System roles cannot be renamed."
                )

            if "code" in attrs and attrs["code"] != self.instance.code:
                raise serializers.ValidationError(
                    "System role codes cannot be changed."
                )

        return attrs


class UserRoleSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(
        source="user.email",
        read_only=True,
    )
    role_name = serializers.CharField(
        source="role.name",
        read_only=True,
    )
    assigned_by_email = serializers.EmailField(
        source="assigned_by.email",
        read_only=True,
    )

    class Meta:
        model = UserRole
        fields = [
            "id",
            "user",
            "user_email",
            "role",
            "role_name",
            "assigned_by",
            "assigned_by_email",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "assigned_by",
            "created_at",
        ]


class DataAccessRuleSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(
        source="user.email",
        read_only=True,
    )
    role_name = serializers.CharField(
        source="role.name",
        read_only=True,
    )

    class Meta:
        model = DataAccessRule
        fields = [
            "id",
            "resource",
            "scope",
            "user",
            "user_email",
            "role",
            "role_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        user = attrs.get(
            "user",
            self.instance.user if self.instance else None,
        )
        role = attrs.get(
            "role",
            self.instance.role if self.instance else None,
        )

        if bool(user) == bool(role):
            raise serializers.ValidationError(
                "A data access rule must belong to exactly one user or one role."
            )

        return attrs


class AccessAuditLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.EmailField(
        source="actor.email",
        read_only=True,
    )
    actor_name = serializers.SerializerMethodField()
    target_user_email = serializers.EmailField(
        source="target_user.email",
        read_only=True,
    )
    target_role_name = serializers.CharField(
        source="target_role.name",
        read_only=True,
    )

    class Meta:
        model = AccessAuditLog
        fields = [
            "id",
            "actor",
            "actor_email",
            "actor_name",
            "target_user",
            "target_user_email",
            "target_role",
            "target_role_name",
            "object_type",
            "object_id",
            "action",
            "details",
            "created_at",
        ]
        read_only_fields = fields

    def get_actor_name(self, obj):
        if not obj.actor:
            return "System"
        full = f"{obj.actor.first_name} {obj.actor.last_name}".strip()
        return full or obj.actor.email
