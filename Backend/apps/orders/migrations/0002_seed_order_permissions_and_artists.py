from django.db import migrations


ORDER_PERMISSIONS = [
    ("orders.view", "View Orders", "orders", "view", "View customer orders and HitPay payments."),
    ("orders.validate", "Validate Orders", "orders", "validate", "Validate customer orders and payments."),
    ("orders.manage", "Manage Orders", "orders", "manage", "Update order fulfillment status."),
    ("appointments.view", "View Artist Appointments", "appointments", "view", "View booked artist consultation appointments."),
    ("appointments.assign", "Assign Artists", "appointments", "assign", "Assign artists to project appointments."),
    ("artists.manage", "Manage Artists", "artists", "manage", "Add, edit, and manage artist profiles."),
]

DEFAULT_ARTISTS = [
    {
        "name": "Elena Santos",
        "email": "elena.santos@awardscentral.ph",
        "phone_number": "+63 917 555 0101",
        "specialty": "3D Crystal & Glass Engraving",
        "bio": "Lead 3D engraving specialist focusing on corporate crystal awards and custom medallions.",
    },
    {
        "name": "Marco Villanueva",
        "email": "marco.villanueva@awardscentral.ph",
        "phone_number": "+63 917 555 0102",
        "specialty": "Plaques, Trophies & Metal Etching",
        "bio": "Senior trophy designer specializing in custom plaques, metallic accents, and event branding.",
    },
]


def seed_permissions_and_artists(apps, schema_editor):
    AccessPermission = apps.get_model("accounts", "AccessPermission")
    Role = apps.get_model("accounts", "Role")
    RolePermission = apps.get_model("accounts", "RolePermission")
    Artist = apps.get_model("orders", "Artist")

    created_perms = []
    for code, name, page, action, description in ORDER_PERMISSIONS:
        perm, _ = AccessPermission.objects.get_or_create(
            code=code,
            defaults={
                "name": name,
                "page": page,
                "action": action,
                "description": description,
            },
        )
        created_perms.append(perm)

    admin_role = Role.objects.filter(code="admin").first()
    if admin_role:
        for perm in created_perms:
            RolePermission.objects.get_or_create(
                role=admin_role,
                permission=perm,
            )

    if not Artist.objects.exists():
        for artist_data in DEFAULT_ARTISTS:
            Artist.objects.get_or_create(
                email=artist_data["email"],
                defaults=artist_data,
            )


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0001_initial"),
        ("accounts", "0005_migrate_customers_and_customization_owners"),
    ]

    operations = [
        migrations.RunPython(seed_permissions_and_artists, noop_reverse),
    ]
