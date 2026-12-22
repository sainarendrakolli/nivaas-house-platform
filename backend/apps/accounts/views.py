from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.db import transaction
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from . import tasks
from .models import User
from .serializers import ForgotPasswordSerializer, LoginSerializer, RegisterSerializer, ResetPasswordSerializer, UserSerializer


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    refresh["email"] = user.email
    refresh["account_type"] = user.account_type
    refresh["roles"] = user.role_codes
    return {"refresh": str(refresh), "access": str(refresh.access_token)}


def session_payload(user):
    return {**tokens_for(user), "user": UserSerializer(user).data}


class RegisterView(APIView):
    """Create an account with a purpose (account type). Partners also get a provider profile."""

    throttle_scope = "register"

    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        from apps.providers.services import create_provider_for

        with transaction.atomic():
            user = User.objects.create_user(email=d["email"], password=d["password"], name=d["name"].strip(), phone=d.get("phone", "").strip())
            user.account_type = d["account_type"]
            user.last_login = timezone.now()
            user.save(update_fields=["account_type", "last_login"])
            user.add_role(User.ROLE_FOR_TYPE[user.account_type])
            if user.is_partner:
                create_provider_for(user, business_name=d.get("business_name") or d["name"], category=d.get("category"), locality=d.get("locality"))
        tasks.send_welcome_email(user)
        return Response(session_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    throttle_scope = "login"

    def post(self, request):
        s = LoginSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = authenticate(request, email=s.validated_data["email"], password=s.validated_data["password"])
        if not user:
            exists = User.objects.filter(email=s.validated_data["email"], is_active=True).first()
            if exists and not exists.has_usable_password():
                return Response(
                    {"detail": "This account has no password yet. Use “Forgot password” to set one.", "code": "no_password"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            return Response({"detail": "Incorrect email or password."}, status=status.HTTP_400_BAD_REQUEST)
        user.last_login = timezone.now()
        user.save(update_fields=["last_login"])
        return Response(session_payload(user))


class ForgotPasswordView(APIView):
    throttle_scope = "password_reset"

    def post(self, request):
        s = ForgotPasswordSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = User.objects.filter(email=s.validated_data["email"], is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            tasks.send_password_reset(user, f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}")
        # Same answer either way so the form can't be used to discover accounts.
        return Response({"detail": "If an account exists for that email, we've sent a link to reset the password."})


class ResetPasswordView(APIView):
    throttle_scope = "password_reset"

    def post(self, request):
        s = ResetPasswordSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(s.validated_data["uid"])), is_active=True)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            user = None
        if not user or not default_token_generator.check_token(user, s.validated_data["token"]):
            return Response({"detail": "This reset link is invalid or has expired. Request a new one."}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(s.validated_data["password"])
        user.last_login = timezone.now()
        user.save(update_fields=["password", "last_login"])
        return Response(session_payload(user))


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user
