from apps.accounts.tasks import queue_email


def _send(to, subject, heading, lines, link, button, quote=""):
    if to:
        queue_email(to, subject, "notice", {"heading": heading, "lines": lines, "link": link, "button": button, "quote": quote})


def partner_emails(provider):
    return [provider.owner.email, *provider.team.values_list("user__email", flat=True)]


def new_thread(t, first_message):
    who = t.customer.name or t.customer.email
    for to in partner_emails(t.provider):
        _send(
            to,
            f"New {t.get_kind_display().lower()}: {t.subject}",
            f"{who} sent you a {t.get_kind_display().lower()}",
            [x for x in [f"About: {t.item_title}" if t.item_title else "", f"Preferred: {t.preferred_date or ''} {t.preferred_time}".strip() if t.preferred_date else ""] if x and x != "Preferred:"],
            "/partner/inbox",
            "Reply in your inbox",
            first_message,
        )


def new_message(t, msg):
    from_partner = msg.sender_id != t.customer_id
    who = t.provider.display_name if from_partner else (t.customer.name or t.customer.email)
    targets = [t.customer.email] if from_partner else partner_emails(t.provider)
    for to in targets:
        _send(to, f"New reply: {t.subject}", f"{who} replied", [], "/dashboard/messages" if from_partner else "/partner/inbox", "Open conversation", msg.body)


def thread_status(t):
    _send(t.customer.email, f"{t.subject}: {t.get_status_display()}", f"{t.provider.display_name} marked your request “{t.get_status_display()}”", [t.subject], "/dashboard/messages", "View request")


def order_placed(o):
    for to in partner_emails(o.provider):
        _send(to, f"New order #{o.number}", f"New order #{o.number}", [f"{len(o.items)} item(s), ₹{o.subtotal:,} · cash on delivery", f"Deliver to: {o.address}", f"Phone: {o.phone}"], "/partner/orders", "Open orders")
    _send(o.customer.email, f"Order #{o.number} placed", f"Your order #{o.number} is placed", [f"{o.provider.display_name} will confirm it soon. Total ₹{o.subtotal:,}, pay on delivery."], "/dashboard/orders", "Track order")


def order_status(o):
    _send(o.customer.email, f"Order #{o.number}: {o.get_status_display()}", f"Order #{o.number} is {o.get_status_display().lower()}", [o.provider.display_name], "/dashboard/orders", "Track order")


def new_proposal(p):
    for to in partner_emails(p.requirement.owner):
        _send(to, f"New proposal: {p.requirement.title}", f"{p.provider.display_name} sent a proposal", [p.requirement.title], "/partner/requirements", "Review proposals", p.message)


def proposal_status(p):
    for to in partner_emails(p.provider):
        _send(to, f"Proposal {p.get_status_display().lower()}: {p.requirement.title}", f"Your proposal was {p.get_status_display().lower()}", [f"{p.requirement.owner.display_name} · {p.requirement.title}"], "/partner/opportunities", "View opportunities")


def team_invite(user, provider, link):
    _send(user.email, f"You've been added to {provider.display_name} on Nivaas", f"Join {provider.display_name} on Nivaas", ["Set a password to start managing the profile, listings and enquiries."], link, "Set your password")
