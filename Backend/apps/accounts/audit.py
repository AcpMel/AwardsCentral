from .models import AccessAuditLog


def log_admin_action(
    request,
    *,
    action: str,
    object_type: str,
    object_id: str | int = "",
    details: dict | None = None,
    target_user=None,
    target_role=None,
):
    """
    Persist an administration change history entry in AccessAuditLog
    with actor, timestamp, target object, and before/after change details.
    """
    actor = getattr(request, "user", None)
    if actor is not None and not getattr(actor, "is_authenticated", False):
        actor = None

    AccessAuditLog.objects.create(
        actor=actor,
        target_user=target_user,
        target_role=target_role,
        object_type=object_type,
        object_id=str(object_id) if object_id is not None else "",
        action=action,
        details=details or {},
    )
