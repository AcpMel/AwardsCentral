from django.contrib.auth import get_user_model
from django.db import migrations


def seed_audit_logs_permission(apps, schema_editor):
    AccessPermission = apps.get_model("accounts", "AccessPermission")
    Role = apps.get_model("accounts", "Role")
    RolePermission = apps.get_model("accounts", "RolePermission")

    perm, created = AccessPermission.objects.get_or_create(
        code="audit_logs.view",
        defaults={
            "name": "View Change History Logs",
            "page": "audit_logs",
            "action": "view",
            "description": "View administration change history and RBAC audit logs.",
        },
    )
    if not created:
        perm.name = "View Change History Logs"
        perm.page = "audit_logs"
        perm.action = "view"
        perm.description = "View administration change history and RBAC audit logs."
        perm.save(update_fields=["name", "page", "action", "description"])

    admin_role = Role.objects.filter(code="admin").first()
    if admin_role:
        RolePermission.objects.get_or_create(role=admin_role, permission=perm)


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0008_seed_button_permissions"),
    ]

    operations = [
        migrations.RunPython(seed_audit_logs_permission, noop_reverse),
    ]
