
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404

from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from apps.accounts.rbac_permissions import HasRBACPermission
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Role,
    AccessPermission,
    UserRole,
    DataAccessRule,
    AccessAuditLog,
)

from .rbac_permissions import user_has_permission
from .rbac_serializers import (
    RoleSerializer,
    AccessPermissionSerializer,
    UserRoleSerializer,
    DataAccessRuleSerializer,
    AccessAuditLogSerializer,
)

User = get_user_model()


class RBACAPIView(APIView):
    permission_classes = [IsAuthenticated]

    required_permission = None

    def check_rbac_permission(self, request):
        if getattr(request.user, "is_superuser", False):
            return True

        if not self.required_permission:
            return False

        return user_has_permission(
            request.user,
            self.required_permission,
        )

    def permission_denied_response(self):
        return Response(
            {
                "detail": "You do not have permission to perform this action."
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    def create_audit_log(
        self,
        request,
        action,
        object_type,
        object_id="",
        target_user=None,
        target_role=None,
        details=None,
    ):
        AccessAuditLog.objects.create(
            actor=request.user,
            target_user=target_user,
            target_role=target_role,
            object_type=object_type,
            object_id=str(object_id),
            action=action,
            details=details or {},
        )


class RoleListCreateView(RBACAPIView):
    required_permission = "roles.view"

    def get(self, request):
        if not self.check_rbac_permission(request):
            return self.permission_denied_response()

        roles = Role.objects.prefetch_related("permissions", "users")
        serializer = RoleSerializer(roles, many=True)

        return Response(serializer.data)

    def post(self, request):
        if not user_has_permission(request.user, "roles.manage"):
            return self.permission_denied_response()

        serializer = RoleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            role = serializer.save()

            self.create_audit_log(
                request=request,
                action="role_created",
                object_type="role",
                object_id=role.pk,
                target_role=role,
                details={
                    "name": role.name,
                    "code": role.code,
                },
            )

        return Response(
            RoleSerializer(role).data,
            status=status.HTTP_201_CREATED,
        )


class RoleDetailView(RBACAPIView):
    required_permission = "roles.view"

    def get_object(self, pk):
        return get_object_or_404(
            Role.objects.prefetch_related("permissions", "users"),
            pk=pk,
        )

    def get(self, request, pk):
        if not self.check_rbac_permission(request):
            return self.permission_denied_response()

        role = self.get_object(pk)
        return Response(RoleSerializer(role).data)

    def patch(self, request, pk):
        if not user_has_permission(request.user, "roles.manage"):
            return self.permission_denied_response()

        role = self.get_object(pk)

        if role.is_system and not getattr(request.user, "is_superuser", False):
            return Response(
                {"detail": "System roles cannot be modified."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        old_name = role.name
        old_code = role.code
        old_desc = role.description
        old_perms = set(role.permissions.values_list("code", flat=True))

        serializer = RoleSerializer(
            role,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            role = serializer.save()
            new_perms = set(role.permissions.values_list("code", flat=True))
            changes = {}
            if old_name != role.name:
                changes["name"] = {"old": old_name, "new": role.name}
            if old_code != role.code:
                changes["code"] = {"old": old_code, "new": role.code}
            if old_desc != role.description:
                changes["description"] = {"old": old_desc, "new": role.description}
            added_perms = sorted(new_perms - old_perms)
            removed_perms = sorted(old_perms - new_perms)
            if added_perms or removed_perms:
                changes["permissions"] = {
                    "added": added_perms,
                    "removed": removed_perms,
                }

            self.create_audit_log(
                request=request,
                action="role_updated",
                object_type="role",
                object_id=role.pk,
                target_role=role,
                details={
                    "role_name": role.name,
                    "updated_fields": list(serializer.validated_data.keys()),
                    "changes": changes,
                },
            )

        return Response(RoleSerializer(role).data)

    def delete(self, request, pk):
        if not user_has_permission(request.user, "roles.manage"):
            return self.permission_denied_response()

        role = self.get_object(pk)

        if role.is_system:
            return Response(
                {"detail": "System roles cannot be deleted."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        role_details = {
            "name": role.name,
            "code": role.code,
        }

        with transaction.atomic():
            self.create_audit_log(
                request=request,
                action="role_deleted",
                object_type="role",
                object_id=role.pk,
                target_role=None,
                details=role_details,
            )
            role.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)


class AccessPermissionListView(RBACAPIView):
    required_permission = "permissions.view"

    def get(self, request):
        if not any(
            user_has_permission(request.user, code)
            for code in (
                "permissions.view",
                "roles.view",
                "roles.manage",
                "users.roles.manage",
            )
        ):
            return self.permission_denied_response()

        permissions = AccessPermission.objects.all()
        serializer = AccessPermissionSerializer(
            permissions,
            many=True,
        )

        return Response(serializer.data)

    def post(self, request):
        if not user_has_permission(request.user, "permissions.manage"):
            return self.permission_denied_response()

        serializer = AccessPermissionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            permission = serializer.save()

            self.create_audit_log(
                request=request,
                action="permission_created",
                object_type="permission",
                object_id=permission.pk,
                details={
                    "code": permission.code,
                    "page": permission.page,
                    "action": permission.action,
                },
            )

        return Response(
            AccessPermissionSerializer(permission).data,
            status=status.HTTP_201_CREATED,
        )


class UserRoleListView(RBACAPIView):
    required_permission = "users.roles.view"

    def get(self, request):
        if not self.check_rbac_permission(request):
            return self.permission_denied_response()

        assignments = UserRole.objects.select_related(
            "user",
            "role",
            "assigned_by",
        )

        user_id = request.query_params.get("user_id")
        if user_id:
            assignments = assignments.filter(user_id=user_id)

        serializer = UserRoleSerializer(
            assignments,
            many=True,
        )

        return Response(serializer.data)

    def post(self, request):
        if not user_has_permission(request.user, "users.roles.manage"):
            return self.permission_denied_response()

        user_id = request.data.get("user")
        role_id = request.data.get("role")

        target_user = get_object_or_404(User, pk=user_id)
        role = get_object_or_404(Role, pk=role_id)

        if target_user.is_superuser:
            return Response(
                {"detail": "Super Users do not need role assignments."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if target_user.pk == request.user.pk:
            return Response(
                {"detail": "You cannot change your own role assignments."},
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            assignment, created = UserRole.objects.get_or_create(
                user=target_user,
                role=role,
                defaults={"assigned_by": request.user},
            )

            if not created:
                return Response(
                    {"detail": "This role is already assigned to the user."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not target_user.is_staff:
                target_user.is_staff = True
                target_user.save(update_fields=["is_staff"])

            self.create_audit_log(
                request=request,
                action="user_role_assigned",
                object_type="user_role",
                object_id=assignment.pk,
                target_user=target_user,
                target_role=role,
                details={
                    "role_code": role.code,
                    "role_name": role.name,
                },
            )

        return Response(
            UserRoleSerializer(assignment).data,
            status=status.HTTP_201_CREATED,
        )


class UserRoleDetailView(RBACAPIView):
    required_permission = "users.roles.manage"

    def delete(self, request, pk):
        if not self.check_rbac_permission(request):
            return self.permission_denied_response()

        assignment = get_object_or_404(
            UserRole.objects.select_related("user", "role"),
            pk=pk,
        )

        if assignment.user.pk == request.user.pk:
            return Response(
                {"detail": "You cannot remove your own role assignments."},
                status=status.HTTP_403_FORBIDDEN,
            )

        assignment_details = {
            "user_email": assignment.user.email,
            "role_name": assignment.role.name,
            "role_code": assignment.role.code,
        }

        with transaction.atomic():
            self.create_audit_log(
                request=request,
                action="user_role_removed",
                object_type="user_role",
                object_id=assignment.pk,
                target_user=assignment.user,
                target_role=assignment.role,
                details=assignment_details,
            )
            assignment.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)


class DataAccessRuleListCreateView(RBACAPIView):
    required_permission = "data_access.view"

    def get(self, request):
        if not self.check_rbac_permission(request):
            return self.permission_denied_response()

        rules = DataAccessRule.objects.select_related("user", "role")
        serializer = DataAccessRuleSerializer(rules, many=True)

        return Response(serializer.data)

    def post(self, request):
        if not user_has_permission(request.user, "data_access.manage"):
            return self.permission_denied_response()

        serializer = DataAccessRuleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            rule = serializer.save()

            self.create_audit_log(
                request=request,
                action="data_access_rule_created",
                object_type="data_access_rule",
                object_id=rule.pk,
                target_user=rule.user,
                target_role=rule.role,
                details={
                    "resource": rule.resource,
                    "scope": rule.scope,
                },
            )

        return Response(
            DataAccessRuleSerializer(rule).data,
            status=status.HTTP_201_CREATED,
        )


class DataAccessRuleDetailView(RBACAPIView):
    required_permission = "data_access.manage"

    def patch(self, request, pk):
        if not self.check_rbac_permission(request):
            return self.permission_denied_response()

        rule = get_object_or_404(DataAccessRule, pk=pk)

        serializer = DataAccessRuleSerializer(
            rule,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            serializer.save()

            self.create_audit_log(
                request=request,
                action="data_access_rule_updated",
                object_type="data_access_rule",
                object_id=rule.pk,
                target_user=rule.user,
                target_role=rule.role,
                details={
                    "resource": rule.resource,
                    "scope": rule.scope,
                },
            )

        return Response(DataAccessRuleSerializer(rule).data)

    def delete(self, request, pk):
        if not self.check_rbac_permission(request):
            return self.permission_denied_response()

        rule = get_object_or_404(DataAccessRule, pk=pk)

        details = {
            "resource": rule.resource,
            "scope": rule.scope,
        }

        with transaction.atomic():
            self.create_audit_log(
                request=request,
                action="data_access_rule_deleted",
                object_type="data_access_rule",
                object_id=rule.pk,
                target_user=rule.user,
                target_role=rule.role,
                details=details,
            )
            rule.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)


class AccessAuditLogListView(RBACAPIView):
    required_permission = "audit_logs.view"

    def get(self, request):
        if not (
            getattr(request.user, "is_superuser", False)
            or user_has_permission(request.user, "audit_logs.view")
            or user_has_permission(request.user, "roles.view")
        ):
            return self.permission_denied_response()

        logs = AccessAuditLog.objects.select_related(
            "actor",
            "target_user",
            "target_role",
        )

        action = (request.query_params.get("action") or "").strip()
        if action:
            logs = logs.filter(action__icontains=action)

        object_type = (request.query_params.get("object_type") or "").strip()
        if object_type:
            logs = logs.filter(object_type=object_type)

        actor = (request.query_params.get("actor") or "").strip()
        if actor:
            logs = logs.filter(
                Q(actor__email__icontains=actor)
                | Q(actor__first_name__icontains=actor)
                | Q(actor__last_name__icontains=actor)
            )

        date_from = (request.query_params.get("date_from") or "").strip()
        if date_from:
            logs = logs.filter(created_at__date__gte=date_from)

        date_to = (request.query_params.get("date_to") or "").strip()
        if date_to:
            logs = logs.filter(created_at__date__lte=date_to)

        search = (request.query_params.get("search") or "").strip()
        if search:
            logs = logs.filter(
                Q(actor__email__icontains=search)
                | Q(actor__first_name__icontains=search)
                | Q(actor__last_name__icontains=search)
                | Q(object_type__icontains=search)
                | Q(object_id__icontains=search)
                | Q(action__icontains=search)
                | Q(target_user__email__icontains=search)
                | Q(target_role__name__icontains=search)
            )

        paginator = PageNumberPagination()
        paginator.page_size = 25
        paginator.page_size_query_param = "page_size"
        paginator.max_page_size = 100
        page = paginator.paginate_queryset(logs, request, view=self)
        serializer = AccessAuditLogSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)
