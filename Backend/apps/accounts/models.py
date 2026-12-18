
from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.contrib.auth.models import (
    AbstractUser,
    AbstractBaseUser,
    BaseUserManager,
)


# =====================================================
# USER MANAGER
# =====================================================

class UserManager(BaseUserManager):

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")

        email = self.normalize_email(email).lower()

        user = self.model(
            email=email,
            **extra_fields
        )

        user.set_password(password)
        user.save(using=self._db)

        return user

    def create_superuser(self, email, password=None, **extra_fields):

        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")

        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self.create_user(
            email=email,
            password=password,
            **extra_fields
        )


# =====================================================
# ADMIN / SYSTEM USER MODEL
# =====================================================

class User(AbstractUser):

    username = None

    email = models.EmailField(
        unique=True,
        max_length=255
    )

    phone_number = models.CharField(
        max_length=20,
        blank=True,
        null=True
    )

    # ADDRESS INFORMATION

    street_address = models.CharField(
        max_length=255,
        blank=True,
        default=""
    )

    barangay = models.CharField(
        max_length=150,
        blank=True,
        default=""
    )

    city = models.CharField(
        max_length=150,
        blank=True,
        default=""
    )

    province = models.CharField(
        max_length=150,
        blank=True,
        default=""
    )

    postal_code = models.CharField(
        max_length=20,
        blank=True,
        default=""
    )

    country = models.CharField(
        max_length=100,
        blank=True,
        default="Philippines"
    )

    # RBAC

    roles = models.ManyToManyField(
        "Role",
        through="UserRole",
        through_fields=("user", "role"),
        related_name="users",
        blank=True
    )

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    def __str__(self):
        return self.email


# =====================================================
# ROLE MODEL
# =====================================================

class Role(models.Model):

    name = models.CharField(
        max_length=100,
        unique=True
    )

    code = models.SlugField(
        max_length=100,
        unique=True
    )

    description = models.TextField(
        blank=True,
        default=""
    )

    is_system = models.BooleanField(
        default=False
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    permissions = models.ManyToManyField(
        "AccessPermission",
        through="RolePermission",
        related_name="roles",
        blank=True
    )

    class Meta:
        db_table = "account_roles"
        ordering = ["name"]

    def __str__(self):
        return self.name


# =====================================================
# ACCESS PERMISSION MODEL
# =====================================================

class AccessPermission(models.Model):

    code = models.CharField(
        max_length=150,
        unique=True
    )

    name = models.CharField(
        max_length=150
    )

    page = models.CharField(
        max_length=100,
        db_index=True
    )

    action = models.CharField(
        max_length=50
    )

    description = models.TextField(
        blank=True,
        default=""
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:
        db_table = "account_access_permissions"
        ordering = ["page", "action"]
        constraints = [
            models.UniqueConstraint(
                fields=["page", "action"],
                name="unique_permission_per_page_action"
            )
        ]

    def __str__(self):
        return self.code


# =====================================================
# ROLE PERMISSION MODEL
# =====================================================

class RolePermission(models.Model):

    role = models.ForeignKey(
        Role,
        on_delete=models.CASCADE,
        related_name="role_permissions"
    )

    permission = models.ForeignKey(
        AccessPermission,
        on_delete=models.CASCADE,
        related_name="permission_roles"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:
        db_table = "account_role_permissions"
        constraints = [
            models.UniqueConstraint(
                fields=["role", "permission"],
                name="unique_role_permission"
            )
        ]

    def __str__(self):
        return f"{self.role.name} - {self.permission.code}"


# =====================================================
# USER ROLE MODEL
# =====================================================

class UserRole(models.Model):

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="user_roles"
    )

    role = models.ForeignKey(
        Role,
        on_delete=models.CASCADE,
        related_name="role_users"
    )

    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_user_roles"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:
        db_table = "account_user_roles"
        constraints = [
            models.UniqueConstraint(
                fields=["user", "role"],
                name="unique_user_role"
            )
        ]
        indexes = [
            models.Index(
                fields=["user", "role"],
                name="idx_user_role_lookup"
            )
        ]

    def __str__(self):
        return f"{self.user.email} - {self.role.name}"


# =====================================================
# DATA ACCESS RULE MODEL
# =====================================================

class DataAccessRule(models.Model):

    class Scope(models.TextChoices):
        ALL = "all", "All Records"
        ASSIGNED = "assigned", "Assigned Records"
        OWN = "own", "Own Records"
        RESTRICTED = "restricted", "Restricted Records"

    resource = models.CharField(
        max_length=100,
        db_index=True
    )

    scope = models.CharField(
        max_length=20,
        choices=Scope.choices,
        default=Scope.ALL
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="data_access_rules"
    )

    role = models.ForeignKey(
        Role,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="data_access_rules"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        db_table = "account_data_access_rules"
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(user__isnull=False, role__isnull=True) |
                    Q(user__isnull=True, role__isnull=False)
                ),
                name="data_rule_requires_user_or_role"
            ),
            models.UniqueConstraint(
                fields=["user", "resource"],
                condition=Q(user__isnull=False),
                name="unique_user_data_access_rule"
            ),
            models.UniqueConstraint(
                fields=["role", "resource"],
                condition=Q(role__isnull=False),
                name="unique_role_data_access_rule"
            )
        ]

    def __str__(self):
        subject = self.user.email if self.user else self.role.name
        return f"{subject} - {self.resource} - {self.scope}"


# =====================================================
# ACCESS AUDIT LOG MODEL
# =====================================================

class AccessAuditLog(models.Model):

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="access_audit_actions"
    )

    target_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="access_audit_entries"
    )

    target_role = models.ForeignKey(
        Role,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_entries"
    )

    object_type = models.CharField(
        max_length=100
    )

    object_id = models.CharField(
        max_length=100,
        blank=True,
        default=""
    )

    action = models.CharField(
        max_length=100,
        db_index=True
    )

    details = models.JSONField(
        default=dict,
        blank=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
        db_index=True
    )

    class Meta:
        db_table = "account_access_audit_logs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["actor", "-created_at"],
                name="idx_access_audit_actor"
            ),
            models.Index(
                fields=["target_user", "-created_at"],
                name="idx_access_audit_target"
            )
        ]

    def __str__(self):
        return f"{self.action} - {self.object_type} - {self.created_at}"


# =====================================================
# CUSTOMER MANAGER
# =====================================================

class CustomerManager(BaseUserManager):

    def create_user(self, email, password=None, **extra_fields):

        if not email:
            raise ValueError("An email address is required.")

        email = self.normalize_email(email).lower()

        customer = self.model(
            email=email,
            **extra_fields
        )

        customer.set_password(password)
        customer.save(using=self._db)

        return customer

    def create_superuser(self, email, password=None, **extra_fields):
        raise NotImplementedError(
            "Customer accounts cannot be superusers."
        )


# =====================================================
# CUSTOMER MODEL
# Separate database table for e-commerce customers
# =====================================================

class Customer(AbstractBaseUser):

    email = models.EmailField(
        unique=True,
        max_length=255
    )

    first_name = models.CharField(
        max_length=150,
        blank=True,
        default=""
    )

    last_name = models.CharField(
        max_length=150,
        blank=True,
        default=""
    )

    phone_number = models.CharField(
        max_length=20,
        blank=True,
        null=True
    )

    # CUSTOMER SHIPPING ADDRESS

    street_address = models.CharField(
        max_length=255,
        blank=True,
        default=""
    )

    barangay = models.CharField(
        max_length=150,
        blank=True,
        default=""
    )

    city = models.CharField(
        max_length=150,
        blank=True,
        default=""
    )

    province = models.CharField(
        max_length=150,
        blank=True,
        default=""
    )

    postal_code = models.CharField(
        max_length=20,
        blank=True,
        default=""
    )

    country = models.CharField(
        max_length=100,
        blank=True,
        default="Philippines"
    )

    is_active = models.BooleanField(
        default=True
    )

    # Use default instead of auto_now_add so existing
    # customer registration dates can be preserved.
    date_joined = models.DateTimeField(
        default=timezone.now
    )

    objects = CustomerManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    class Meta:
        db_table = "accounts_customer"
        ordering = ["-date_joined"]
        verbose_name = "Customer"
        verbose_name_plural = "Customers"

    def __str__(self):
        return self.email


# =====================================================
# PASSWORD RESET VERIFICATION CODE
# =====================================================

class PasswordResetCode(models.Model):
    class AccountType(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        ADMIN = "admin", "Administrator"

    account_type = models.CharField(
        max_length=20,
        choices=AccountType.choices,
        db_index=True,
    )
    email = models.EmailField(max_length=255, db_index=True)
    code = models.CharField(max_length=6)
    is_verified = models.BooleanField(default=False)
    is_used = models.BooleanField(default=False)
    attempts = models.PositiveIntegerField(default=0)
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "accounts_password_reset_codes"
        ordering = ["-created_at"]

    def is_expired(self):
        return timezone.now() >= self.expires_at

    def __str__(self):
        return f"{self.account_type}:{self.email} ({self.code})"
