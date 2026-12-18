from django.db import migrations


def seed_customers_permission(apps, schema_editor):
    AccessPermission = apps.get_model("accounts", "AccessPermission")
    Role = apps.get_model("accounts", "Role")
    RolePermission = apps.get_model("accounts", "RolePermission")

    perm, _ = AccessPermission.objects.get_or_create(
        code="customers.view",
        defaults={
            "name": "View Customers",
            "page": "customers",
            "action": "view",
            "description": "View e-commerce customers and their order histories.",
        },
    )

    admin_role = Role.objects.filter(code="admin").first()
    if admin_role:
        RolePermission.objects.get_or_create(
            role=admin_role,
            permission=perm,
        )


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0003_alter_artistappointment_meeting_type"),
        ("accounts", "0005_migrate_customers_and_customization_owners"),
    ]

    operations = [
        migrations.RunPython(seed_customers_permission, noop_reverse),
    ]
