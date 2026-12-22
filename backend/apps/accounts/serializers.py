from django.contrib.auth import password_validation
from rest_framework import serializers

from .models import User


class RegisterSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8, max_length=128)
    phone = serializers.CharField(max_length=15, required=False, allow_blank=True)
    account_type = serializers.ChoiceField(choices=User.AccountType.choices)
    business_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    category = serializers.CharField(max_length=50, required=False, allow_blank=True)
    locality = serializers.CharField(max_length=60, required=False, allow_blank=True)

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists. Log in instead.")
        return value

    def validate_password(self, value):
        password_validation.validate_password(value)
        return value


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate_email(self, value):
        return value.strip().lower()


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        return value.strip().lower()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(min_length=8, max_length=128)

    def validate_password(self, value):
        password_validation.validate_password(value)
        return value


class UserSerializer(serializers.ModelSerializer):
    roles = serializers.ListField(source="role_codes", read_only=True)
    date_joined = serializers.DateTimeField(source="created_at", read_only=True)
    account_type_label = serializers.CharField(source="get_account_type_display", read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "name", "phone", "avatar_url", "account_type", "account_type_label", "is_staff", "roles", "date_joined"]
        read_only_fields = ["id", "email", "account_type", "is_staff", "roles", "date_joined"]
