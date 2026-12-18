from django.db import migrations


def seed_dashboard_permission(apps, schema_editor):
    AccessPermission = apps.get_model("accounts", "AccessPermission")
    Role = apps.get_model("accounts", "Role")
    RolePermission = apps.get_model("accounts", "RolePermission")

    perm, _ = AccessPermission.objects.get_or_create(
        code="dashboard.view",
        defaults={
            "name": "View Dashboard",
            "page": "dashboard",
            "action": "view",
            "description": "Access the admin overview dashboard.",
        },
    )

    for role in Role.objects.filter(code__in=["admin", "marketing"]):
        RolePermission.objects.get_or_create(
            role=role,
            permission=perm,
        )


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0005_migrate_customers_and_customization_owners"),
    ]

    operations = [
        migrations.RunPython(seed_dashboard_permission, noop_reverse),
    ]
