
from rest_framework.permissions import BasePermission


def get_user_permission_codes(user):
    """
    Get all permission codes granted through the user's assigned roles.
    Django superusers have unrestricted access.
    """
    if not user or not user.is_authenticated:
        return set()

    if user.is_superuser:
        return {"*"}

    return set(
        user.roles
        .filter(permissions__isnull=False)
        .values_list("permissions__code", flat=True)
        .distinct()
    )


def user_has_permission(user, permission_code):
    if not user or not user.is_authenticated:
        return False

    if user.is_superuser:
        return True

    if not permission_code:
        return False

    return permission_code in get_user_permission_codes(user)


class HasRBACPermission(BasePermission):
    """
    Supports individual permissions for each ViewSet action.

    Example:

    rbac_action_permissions = {
        "list": "products.view",
        "retrieve": "products.view",
        "create": "products.add",
        "update": "products.edit",
        "partial_update": "products.edit",
        "destroy": "products.delete",
    }
    """

    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        # Support action-specific permissions for DRF ViewSets.
        action = getattr(view, "action", None)

        action_permissions = getattr(
            view,
            "rbac_action_permissions",
            {}
        )

        if action and action_permissions:
            required_permission = action_permissions.get(action)

            if not required_permission:
                return False

            return user_has_permission(
                request.user,
                required_permission
            )

        # Support the existing single-permission configuration.
        required_permission = getattr(
            view,
            "rbac_permission",
            None
        )

        if required_permission:
            return user_has_permission(
                request.user,
                required_permission
            )

        return False


class HasAnyRBACPermission(BasePermission):
    """
    Allow access when the user has at least one specified permission.
    """

    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        required_permissions = getattr(
            view,
            "rbac_permissions",
            []
        )

        if not required_permissions:
            return False

        return any(
            user_has_permission(request.user, code)
            for code in required_permissions
        )


class IsRBACSuperUser(BasePermission):
    """
    Only Django superusers can perform system-level operations.
    """

    message = "Only a Super User can perform this operation."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_superuser
        )
