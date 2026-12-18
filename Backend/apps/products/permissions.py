
from rest_framework.permissions import BasePermission, SAFE_METHODS

from apps.accounts.rbac_utils import get_user_permission_codes


class ProductPermission(BasePermission):
    """
    Handles product and category permissions through ACP RBAC.

    Supported permission codes:
        products.view
        products.add
        products.edit
        products.delete

        categories.view
        categories.add
        categories.edit
        categories.delete
    """

    permission_map = {
        "GET": "view",
        "HEAD": "view",
        "OPTIONS": "view",
        "POST": "add",
        "PUT": "edit",
        "PATCH": "edit",
        "DELETE": "delete",
    }

    def has_permission(self, request, view):
        user = request.user

        # Require authentication.
        if not user or not user.is_authenticated:
            return False

        # Superusers have full access.
        if user.is_superuser:
            return True

        # Determine the required action.
        required_action = self.permission_map.get(request.method)

        if not required_action:
            return False

        # Determine which RBAC module is being accessed.
        module = getattr(view, "permission_module", "products")

        # Build the required permission code.
        permission_code = f"{module}.{required_action}"

        try:
            user_permissions = get_user_permission_codes(user)

            # Support either a set or a list of permission codes.
            return permission_code in user_permissions

        except Exception:
            return False
