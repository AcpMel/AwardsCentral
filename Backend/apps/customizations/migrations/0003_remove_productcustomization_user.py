
from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        (
            "customizations",
            "0002_add_customer_and_created_by",
        ),
        (
            "accounts",
            "0005_migrate_customers_and_customization_owners",
        ),
    ]

    operations = [
        migrations.RemoveField(
            model_name="productcustomization",
            name="user",
        ),
    ]
