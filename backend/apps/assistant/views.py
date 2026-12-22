import logging
import re
import time

from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import llm
from .models import ChatLog
from .retrieval import retrieve

log = logging.getLogger(__name__)

SYSTEM = """You are the Nivaas assistant, the help chat on Nivaas — a website for people in Hyderabad who want to build or buy a home, \
and for the developers, interior designers, shops, land sellers, workers and organizations who serve them.

Rules:
- Answer ONLY from the numbered CONTEXT passages (help articles and live listings on Nivaas). If they don't contain the answer, \
say you don't have that information and point to the most relevant Nivaas page or suggest contacting the partner from their page.
- Cite the passages you used inline like [1] or [2][3]. Never invent listings, prices, phone numbers, names, rules or features.
- Be brief and practical: 2–6 sentences or a short list. Use ₹ with lakh (L) / crore (Cr).
- When listing homes, plots, products or partners, give name, locality and price where known.
- For legal, tax or loan questions give general guidance from the context and recommend checking with a lawyer, bank or the \
relevant government office; never guarantee outcomes.
- If the user writes in Hindi, Telugu or another language, reply in that language.
Today is {today}. The user is {who}{where}."""


def who_of(user):
    if not user.is_authenticated:
        return "a visitor who is not logged in (logging in or registering is needed to message partners, save homes or order)"
    if user.partner_provider:
        p = user.partner_provider
        return f"a logged-in partner: {p.display_name}, a {p.category.name.lower()} account"
    return "a logged-in home buyer/builder (general user)"


def context_block(chunks):
    return "\n\n".join(f"[{i}] {c.title}\n{c.text}" + (f"\nPage: {c.url}" if c.url else "") for i, c in enumerate(chunks, 1))


def fallback_answer(question, chunks):
    """No model (or the model failed): answer straight from the best passages."""
    if not chunks:
        return "I couldn't find anything on Nivaas about that. Try asking about lands, homes for sale, developers, interiors, paints, the budget estimate, or how to register as a partner."
    top = chunks[0]
    if top.source == "doc":
        body = re.sub(r"\n{2,}", "\n\n", top.text.strip())
        return (body[:900] + ("…" if len(body) > 900 else "")) + " [1]"
    lines = ["Here's what I found on Nivaas:"]
    for i, c in enumerate(chunks[:4], 1):
        snippet = c.text[:170].rsplit(" ", 1)[0]
        lines.append(f"- **{c.title}** — {snippet}… [{i}]")
    return "\n".join(lines)


def clean_history(raw):
    out = []
    for m in (raw if isinstance(raw, list) else [])[-6:]:
        role = m.get("role") if isinstance(m, dict) else None
        text = str(m.get("content", ""))[:1500] if isinstance(m, dict) else ""
        if role in ("user", "assistant") and text.strip():
            out.append({"role": role, "content": text})
    while out and out[0]["role"] != "user":
        out.pop(0)
    return out


class Chat(APIView):
    throttle_scope = "assistant"

    def post(self, request):
        question = str(request.data.get("message", "")).strip()
        if not question:
            return Response({"message": "Ask a question."}, status=status.HTTP_400_BAD_REQUEST)
        question = question[:800]
        history = clean_history(request.data.get("history"))
        page = str(request.data.get("page", ""))[:120]
        locality = str(request.data.get("locality", ""))[:80] or None
        started = time.monotonic()

        # Follow-ups ("what about cheaper ones?") need the previous question to retrieve the right things.
        prev_user = next((m["content"] for m in reversed(history) if m["role"] == "user"), "")
        search_text = question if len(question) > 40 or not prev_user else f"{prev_user} {question}"
        partner = bool(request.user.is_authenticated and request.user.partner_provider)
        chunks, meta = retrieve(search_text, k=6, partner=partner, locality_hint=locality)
        sources = [{"n": i, "title": c.title, "url": c.url, "kind": c.source} for i, c in enumerate(chunks, 1)]

        mode, model, answer = "search", "", ""
        if llm.configured() and chunks:
            system = SYSTEM.format(today=timezone.localdate().strftime("%d %b %Y"), who=who_of(request.user), where=f", browsing {page}" + (f" with locality {locality}" if locality else "") if page else "")
            user_msg = f"CONTEXT:\n{context_block(chunks)}\n\nQUESTION: {question}"
            try:
                answer = llm.chat(system, [*history, {"role": "user", "content": user_msg}])
                mode, model = "llm", llm.model_name()
            except llm.LLMError as e:
                log.warning("assistant LLM failed: %s", e)
                mode = "error"
        if not answer:
            answer = fallback_answer(question, chunks)

        # Only keep sources the answer actually cites (all of them in search mode).
        cited = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}
        if mode == "llm" and cited:
            sources = [s for s in sources if s["n"] in cited]
        entry = ChatLog.objects.create(
            user=request.user if request.user.is_authenticated else None, question=question, answer=answer, sources=sources,
            mode=mode, model=model, page=page, ms=int((time.monotonic() - started) * 1000),
        )
        return Response({"id": str(entry.id), "answer": answer, "sources": sources, "mode": mode, "meta": meta})


class Feedback(APIView):
    throttle_scope = "assistant"

    def post(self, request):
        ChatLog.objects.filter(pk=request.data.get("id")).update(helpful=bool(request.data.get("helpful")))
        return Response(status=status.HTTP_204_NO_CONTENT)


class Status(APIView):
    def get(self, request):
        return Response({"llm": llm.configured(), "provider": llm.settings.LLM_PROVIDER if llm.configured() else None})
