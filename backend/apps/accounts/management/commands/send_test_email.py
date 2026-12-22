"""Check email delivery:  python manage.py send_test_email you@gmail.com"""

from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Send a test email straight through the configured SMTP server (no Celery) and report what happened."

    def add_arguments(self, parser):
        parser.add_argument("to")

    def handle(self, to, **opts):
        self.stdout.write(f"SMTP {settings.EMAIL_HOST}:{settings.EMAIL_PORT}  TLS={settings.EMAIL_USE_TLS}  user={settings.EMAIL_HOST_USER or '-'}  from={settings.DEFAULT_FROM_EMAIL}")
        if settings.EMAIL_HOST == "mailpit":
            self.stdout.write(self.style.WARNING("Using Mailpit: the email will appear at http://localhost:8025, not in a real inbox."))
        try:
            send_mail("Nivaas test email", "If you can read this, email delivery works.", settings.DEFAULT_FROM_EMAIL, [to])
        except Exception as e:
            raise CommandError(f"Sending failed: {e}")
        self.stdout.write(self.style.SUCCESS(f"Sent to {to}."))
