import logging

from celery import shared_task

from .emails import send_templated_email


logger = logging.getLogger(__name__)


@shared_task(autoretry_for=(Exception,), retry_backoff=True, max_retries=3)
def send_email_task(to, subject, template, context):
    send_templated_email(to, subject, template, context)


def queue_email(to, subject, template, context):
    """Hand the email to the Celery worker; if the queue (Redis) is unreachable, send it right away instead."""
    try:
        send_email_task.delay(to, subject, template, context)
    except Exception:
        logger.warning("Email queue unavailable, sending %r to %s directly", subject, to)
        try:
            send_templated_email(to, subject, template, context)
        except Exception:
            logger.exception("Sending %r to %s failed", subject, to)


def send_welcome_email(user):
    partner = user.is_partner
    queue_email(
        user.email,
        "Welcome to Nivaas!",
        "welcome",
        {"name": user.name or "", "partner": partner, "home_path": "/partner" if partner else "/dashboard", "account_label": user.get_account_type_display()},
    )


def send_password_reset(user, link):
    queue_email(user.email, "Reset your Nivaas password", "password_reset", {"name": user.name or "", "link": link})
