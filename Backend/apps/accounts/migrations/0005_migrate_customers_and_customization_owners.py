from django.db import migrations, models


def migrate_customers_and_customizations(apps, schema_editor):
    db_alias = schema_editor.connection.alias

    User = apps.get_model("accounts", "User")
    Customer = apps.get_model("accounts", "Customer")
    ProductCustomization = apps.get_model(
        "customizations",
        "ProductCustomization",
    )

    # Customers must not have staff/superuser status
    # and must not have any internal RBAC roles.
    eligible_users = (
        User.objects.using(db_alias)
        .filter(
            is_staff=False,
            is_superuser=False,
            roles__isnull=True,
        )
        .distinct()
        .iterator()
    )

    for user in eligible_users:

        # Preserve the original account information.
        # Copy the password hash directly so customers
        # can continue using their existing passwords.
        customer, created = (
            Customer.objects.using(db_alias).get_or_create(
                email=user.email,
                defaults={
                    "password": user.password,
                    "last_login": user.last_login,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "phone_number": user.phone_number,
                    "street_address": user.street_address,
                    "barangay": user.barangay,
                    "city": user.city,
                    "province": user.province,
                    "postal_code": user.postal_code,
                    "country": user.country,
                    "is_active": user.is_active,
                    "date_joined": user.date_joined,
                },
            )
        )

        # Transfer existing customization ownership
        # from the old User record to the new Customer.
        ProductCustomization.objects.using(db_alias).filter(
            user_id=user.pk
        ).update(
            customer_id=customer.pk
        )

    # Existing customizations associated with internal
    # accounts are retained as internally created records.
    internal_users = (
        User.objects.using(db_alias)
        .filter(
            models.Q(is_staff=True)
            | models.Q(is_superuser=True)
            | models.Q(roles__isnull=False)
        )
        .distinct()
    )

    for user in internal_users.iterator():
        ProductCustomization.objects.using(db_alias).filter(
            user_id=user.pk
        ).update(
            created_by_id=user.pk
        )


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0004_customer"),
        (
            "customizations",
            "0002_add_customer_and_created_by",
        ),
    ]

    operations = [
        migrations.RunPython(
            migrate_customers_and_customizations,
            migrations.RunPython.noop,
        ),
    ]
