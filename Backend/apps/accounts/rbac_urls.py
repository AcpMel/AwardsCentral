
from django.urls import path

from .rbac_views import (
    RoleListCreateView,
    RoleDetailView,
    AccessPermissionListView,
    UserRoleListView,
    UserRoleDetailView,
    DataAccessRuleListCreateView,
    DataAccessRuleDetailView,
    AccessAuditLogListView,
)

from apps.accounts.views import MyPermissionsView


urlpatterns = [
    # Current user's RBAC permissions
    path(
        "me/permissions/",
        MyPermissionsView.as_view(),
        name="rbac-my-permissions",
    ),

    # Roles
    path(
        "roles/",
        RoleListCreateView.as_view(),
        name="rbac-roles",
    ),
    path(
        "roles/<int:pk>/",
        RoleDetailView.as_view(),
        name="rbac-role-detail",
    ),

    # Permission catalog
    path(
        "permissions/",
        AccessPermissionListView.as_view(),
        name="rbac-permissions",
    ),

    # User role assignments
    path(
        "user-roles/",
        UserRoleListView.as_view(),
        name="rbac-user-roles",
    ),
    path(
        "user-roles/<int:pk>/",
        UserRoleDetailView.as_view(),
        name="rbac-user-role-detail",
    ),

    # Data access rules
    path(
        "data-access-rules/",
        DataAccessRuleListCreateView.as_view(),
        name="rbac-data-access-rules",
    ),
    path(
        "data-access-rules/<int:pk>/",
        DataAccessRuleDetailView.as_view(),
        name="rbac-data-access-rule-detail",
    ),

    # Audit logs
    path(
        "audit-logs/",
        AccessAuditLogListView.as_view(),
        name="rbac-audit-logs",
    ),
]
