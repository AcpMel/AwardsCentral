
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0004_customer"),
        ("customizations", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="productcustomization",
            name="customer",
            field=models.ForeignKey(
                to="accounts.customer",
                on_delete=django.db.models.deletion.CASCADE,
                related_name="product_customizations",
                null=True,
                blank=True,
            ),
        ),
        migrations.AddField(
            model_name="productcustomization",
            name="created_by",
            field=models.ForeignKey(
                to=settings.AUTH_USER_MODEL,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="created_customizations",
                null=True,
                blank=True,
            ),
        ),
    ]
