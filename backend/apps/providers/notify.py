from apps.accounts.tasks import queue_email


def approved(p):
    queue_email(
        p.owner.email,
        "You're live on Nivaas",
        "provider_approved",
        {"name": p.display_name, "category": p.category.name},
    )


def rejected(p):
    queue_email(
        p.owner.email,
        "Your Nivaas profile needs changes",
        "provider_rejected",
        {"name": p.display_name, "reason": p.rejection_reason},
    )
