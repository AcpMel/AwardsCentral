from django.db import migrations


BUTTON_PERMISSIONS = [
    # Dashboard
    ("dashboard.view", "View Dashboard", "dashboard", "view", "Access the admin dashboard overview."),
    # Products
    ("products.view", "View Products", "products", "view", "View the products catalog page."),
    ("products.add", "Add Product Button", "products", "add", "Use the Add Product button and form."),
    ("products.edit", "Edit Product Button", "products", "edit", "Use the Edit Product button and modal."),
    ("products.delete", "Delete Product Button", "products", "delete", "Use the Delete Product button."),
    ("products.restore", "Restore Product Button", "products", "restore", "Use the Restore Deleted Product button."),
    # Categories
    ("categories.view", "View Categories", "categories", "view", "View the categories page."),
    ("categories.add", "Add Category Button", "categories", "add", "Use the Add Category button."),
    ("categories.edit", "Edit Category Button", "categories", "edit", "Use the Edit Category button."),
    ("categories.delete", "Delete Category Button", "categories", "delete", "Use the Delete Category button."),
    ("categories.assign_products", "Assign Products Button", "categories", "assign_products", "Use the Assign Products button in categories."),
    # Orders
    ("orders.view", "View Orders", "orders", "view", "View customer orders and payment details."),
    ("orders.validate", "Validate Order Buttons", "orders", "validate", "Use Approve and Reject validation buttons on orders."),
    ("orders.manage", "Update Order Status Button", "orders", "manage", "Use the Save Status button on orders."),
    ("orders.verify_hitpay", "Verify HitPay Payment Button", "orders", "verify_hitpay", "Use the Verify HitPay payment status button."),
    # Appointments
    ("appointments.view", "View Artist Appointments", "appointments", "view", "View booked artist consultation appointments."),
    ("appointments.assign", "Assign Artist Button", "appointments", "assign", "Use the Assign / Reassign Artist button."),
    # Artists
    ("artists.view", "View Artists Directory", "artists", "view", "View the artists directory tab."),
    ("artists.add", "Add Artist Button", "artists", "add", "Use the + Add Artist button."),
    ("artists.edit", "Edit Artist Button", "artists", "edit", "Use the Edit Artist button."),
    ("artists.toggle", "Activate / Deactivate Artist Button", "artists", "toggle", "Use the Activate / Deactivate Artist button."),
    ("artists.manage", "Full Artist Management", "artists", "manage", "Full management access for artist profiles."),
    # Customers
    ("customers.view", "View Customers", "customers", "view", "View the customers table."),
    ("customers.view_history", "View Order History Button", "customers", "view_history", "Use the View Order History button for customers."),
    # Users & Roles
    ("users.roles.view", "View Users", "users", "view", "View the admin users table."),
    ("users.roles.manage", "Manage User Access & Roles Buttons", "users", "manage", "Use Grant/Revoke Admin and Assign Role buttons."),
    ("roles.view", "View Roles & Permissions", "roles", "view", "View the roles and permissions page."),
    ("roles.manage", "Manage Roles Buttons", "roles", "manage", "Use Create, Edit, and Delete Role buttons."),
    ("permissions.view", "View Permissions Catalog", "permissions", "view", "View the permissions catalog."),
]


def seed_button_permissions(apps, schema_editor):
    AccessPermission = apps.get_model("accounts", "AccessPermission")
    Role = apps.get_model("accounts", "Role")
    RolePermission = apps.get_model("accounts", "RolePermission")

    created_perms = []
    for code, name, page, action, description in BUTTON_PERMISSIONS:
        perm, created = AccessPermission.objects.get_or_create(
            code=code,
            defaults={
                "name": name,
                "page": page,
                "action": action,
                "description": description,
            },
        )
        if not created:
            perm.name = name
            perm.page = page
            perm.action = action
            perm.description = description
            perm.save(update_fields=["name", "page", "action", "description"])
        created_perms.append(perm)

    admin_role = Role.objects.filter(code="admin").first()
    if admin_role:
        for perm in created_perms:
            RolePermission.objects.get_or_create(
                role=admin_role,
                permission=perm,
            )


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0007_passwordresetcode"),
        ("orders", "0004_seed_customers_permission"),
    ]

    operations = [
        migrations.RunPython(seed_button_permissions, noop_reverse),
    ]
