from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models

from apps.common.models import BaseModel


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create(self, email, password, **extra):
        if not email:
            raise ValueError("Email is required")
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        user = self._create(email, password, **extra)
        user.add_role(Role.CUSTOMER)
        return user

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True)
        user = self._create(email, password, **extra)
        user.add_role(Role.ADMIN)
        return user


class Role(models.Model):
    CUSTOMER, PROVIDER, ORG_MEMBER, MODERATOR, ADMIN = (
        "customer",
        "provider",
        "org_member",
        "moderator",
        "admin",
    )
    CHOICES = [
        (CUSTOMER, "Customer"),
        (PROVIDER, "Provider"),
        (ORG_MEMBER, "Organization member"),
        (MODERATOR, "Moderator"),
        (ADMIN, "Admin"),
    ]
    code = models.CharField(max_length=32, unique=True, choices=CHOICES)

    def __str__(self):
        return self.get_code_display()


class User(BaseModel, AbstractBaseUser, PermissionsMixin):
    class AccountType(models.TextChoices):
        CUSTOMER = "customer", "General user (buy or build a home)"
        DEVELOPER = "developer", "Developer / builder"
        INTERIOR = "interior", "Interior designer / team"
        SHOP = "shop", "Shop (paints, materials, tiles, hardware, furniture)"
        LAND_SELLER = "land_seller", "Land seller"
        WORKER = "worker", "Worker"
        ORGANIZATION = "organization", "Construction organization"

    ROLE_FOR_TYPE = {
        AccountType.CUSTOMER: Role.CUSTOMER,
        AccountType.DEVELOPER: Role.PROVIDER,
        AccountType.INTERIOR: Role.PROVIDER,
        AccountType.SHOP: Role.PROVIDER,
        AccountType.LAND_SELLER: Role.PROVIDER,
        AccountType.WORKER: Role.PROVIDER,
        AccountType.ORGANIZATION: Role.ORG_MEMBER,
    }

    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=15, blank=True)
    name = models.CharField(max_length=120, blank=True)
    avatar_url = models.URLField(blank=True)
    account_type = models.CharField(max_length=20, choices=AccountType.choices, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    roles = models.ManyToManyField(Role, through="UserRole", related_name="users", blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []
    objects = UserManager()

    def __str__(self):
        return self.email

    @property
    def role_codes(self):
        return list(self.roles.values_list("code", flat=True))

    @property
    def is_partner(self):
        return bool(self.account_type) and self.account_type != self.AccountType.CUSTOMER

    @property
    def partner_provider(self):
        """The partner profile this user works on: their own, or the one they're a team member of."""
        if getattr(self, "_partner_provider", None) is None and self.pk:
            from apps.providers.models import Provider

            # Only a found profile is cached: one can be created later in the same request.
            self._partner_provider = Provider.objects.filter(owner=self).first() or Provider.objects.filter(team__user=self).first()
        return getattr(self, "_partner_provider", None)

    def add_role(self, code):
        role, _ = Role.objects.get_or_create(code=code)
        UserRole.objects.get_or_create(user=self, role=role)


class UserRole(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    role = models.ForeignKey(Role, on_delete=models.CASCADE)
    granted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "role"], name="uniq_user_role")]
