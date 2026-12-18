
from .models import DataAccessRule


SCOPE_PRIORITY = {
    DataAccessRule.Scope.ALL: 1,
    DataAccessRule.Scope.ASSIGNED: 2,
    DataAccessRule.Scope.OWN: 3,
    DataAccessRule.Scope.RESTRICTED: 4,
}


def get_data_access_scope(user, resource):
    if not user or not user.is_authenticated:
        return DataAccessRule.Scope.RESTRICTED

    if user.is_superuser:
        return DataAccessRule.Scope.ALL

    user_rule = DataAccessRule.objects.filter(
        user=user,
        resource=resource,
    ).first()

    if user_rule:
        return user_rule.scope

    role_scopes = list(
        DataAccessRule.objects.filter(
            role__users=user,
            resource=resource,
        ).values_list("scope", flat=True)
    )

    if not role_scopes:
        return DataAccessRule.Scope.RESTRICTED

    return max(
        role_scopes,
        key=lambda scope: SCOPE_PRIORITY[scope],
    )
