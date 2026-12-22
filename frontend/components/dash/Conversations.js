"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarCheck, Check, CheckCheck, Inbox, Mail, Phone, Send, X } from "lucide-react";
import { Avatar, Empty } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { threadsApi } from "@/lib/api";
import c from "./conversations.module.css";

const TONE = { open: "badge-amber", accepted: "", declined: "badge-rose", done: "badge-navy", cancelled: "badge-rose" };
const when = (iso) => {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

/** box="inbox": a partner's incoming requests.  box="sent": a customer's conversations. */
export default function Conversations({ box, emptyText }) {
  const { reloadUnread } = useStore();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [active, setActive] = useState(null);
  const [thread, setThread] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("all");
  const endRef = useRef(null);

  const loadList = useCallback(() => threadsApi.list({ box }).then((r) => setList(r.results)).catch(() => setList([])), [box]);
  const loadThread = useCallback(
    (id) =>
      threadsApi.get(id).then((t) => {
        setThread(t);
        setList((l) => l?.map((x) => (x.id === id ? { ...x, unread: 0 } : x)));
        reloadUnread();
      }),
    [reloadUnread]
  );

  useEffect(() => {
    loadList();
    const t = setInterval(loadList, 30000);
    return () => clearInterval(t);
  }, [loadList]);

  useEffect(() => {
    if (!active) return;
    loadThread(active).catch(() => setThread(null));
    const t = setInterval(() => loadThread(active).catch(() => {}), 15000);
    return () => clearInterval(t);
  }, [active, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [thread?.messages?.length]);

  useEffect(() => {
    if (active || !list?.length || typeof window === "undefined" || window.innerWidth < 900) return;
    setActive(list[0].id);
  }, [list, active]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      const m = await threadsApi.send(active, text.trim());
      setThread((t) => ({ ...t, messages: [...t.messages, m] }));
      setText("");
      loadList();
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (status) => {
    try {
      const t = await threadsApi.setStatus(active, status);
      setThread((x) => ({ ...x, ...t }));
      setList((l) => l.map((x) => (x.id === active ? { ...x, status: t.status, status_label: t.status_label } : x)));
      toast(`Marked ${t.status_label.toLowerCase()}.`);
    } catch (err) {
      toast(err.message);
    }
  };

  if (list === null) return <div className="skeleton" style={{ height: 420 }} />;
  if (!list.length) return <Empty icon={Inbox} title="No conversations yet" text={emptyText} />;

  const shown = list.filter((t) => filter === "all" || (filter === "unread" ? t.unread : t.status === filter));
  const partnerSide = thread?.role === "partner";
  const otherName = (t) => (t.role === "partner" ? t.customer_name : t.provider.name);

  return (
    <div className={`${c.wrap} ${active ? c.hasActive : ""}`}>
      <aside className={c.list}>
        <div className="row wrap" style={{ gap: 6, padding: 10, borderBottom: "1px solid var(--border)" }}>
          {[["all", "All"], ["unread", "Unread"], ["open", "Waiting"], ["accepted", "Accepted"]].map(([k, l]) => (
            <button key={k} className={`chip ${filter === k ? "active" : ""}`} style={{ height: 28, fontSize: 12 }} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {shown.map((t) => (
          <button key={t.id} className={`${c.item} ${t.id === active ? c.itemOn : ""}`} onClick={() => setActive(t.id)} id={`thread-${t.id}`}>
            <Avatar name={otherName(t)} size={38} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="row-between" style={{ gap: 6 }}>
                <strong className={`small ${c.ellipsis}`}>{otherName(t)}</strong>
                <span className="muted tiny">{when(t.last_message_at)}</span>
              </span>
              <span className={`tiny ${c.ellipsis}`} style={{ display: "block", fontWeight: 600 }}>{t.subject}</span>
              <span className={`muted tiny ${c.ellipsis}`} style={{ display: "block" }}>{t.last_message}</span>
              <span className="row" style={{ gap: 6, marginTop: 4 }}>
                <span className={`badge ${TONE[t.status]}`} style={{ fontSize: 10 }}>{t.status_label}</span>
                <span className="muted tiny">{t.kind_label}</span>
              </span>
            </span>
            {t.unread > 0 && <span className="unread-dot">{t.unread}</span>}
          </button>
        ))}
      </aside>

      <section className={c.thread}>
        {!thread ? (
          <div className="muted small" style={{ padding: 30 }}>Choose a conversation.</div>
        ) : (
          <>
            <header className={c.head}>
              <button className={`icon-btn ${c.back}`} onClick={() => { setActive(null); setThread(null); }} aria-label="Back to list"><ArrowLeft size={16} /></button>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row wrap" style={{ gap: 8 }}>
                  <strong>{thread.subject}</strong>
                  <span className={`badge ${TONE[thread.status]}`}>{thread.status_label}</span>
                </div>
                <div className="row wrap muted tiny" style={{ gap: 12, marginTop: 4 }}>
                  <span>{thread.kind_label} · {partnerSide ? `from ${thread.customer_name}` : `to ${thread.provider.name}`}</span>
                  {thread.item_title && (thread.item_url && !partnerSide ? <Link href={thread.item_url} className="link">{thread.item_title}</Link> : <span>{thread.item_title}</span>)}
                  {thread.preferred_date && <span className="row" style={{ gap: 4 }}><CalendarCheck size={12} /> {new Date(thread.preferred_date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} · {thread.preferred_time}</span>}
                  {partnerSide && thread.phone && <a href={`tel:${thread.phone}`} className="row link" style={{ gap: 4 }}><Phone size={12} /> {thread.phone}</a>}
                  {partnerSide && thread.customer_email && <a href={`mailto:${thread.customer_email}`} className="row link" style={{ gap: 4 }}><Mail size={12} /> {thread.customer_email}</a>}
                  {!partnerSide && thread.provider.phone && <a href={`tel:${thread.provider.phone}`} className="row link" style={{ gap: 4 }}><Phone size={12} /> {thread.provider.phone}</a>}
                </div>
              </div>
              <div className="row wrap" style={{ gap: 6 }}>
                {partnerSide && thread.status === "open" && (
                  <>
                    <button className="btn btn-primary btn-sm" onClick={() => setStatus("accepted")} id="thread-accept"><Check size={14} /> Accept</button>
                    <button className="btn btn-outline btn-sm" onClick={() => setStatus("declined")}><X size={14} /> Decline</button>
                  </>
                )}
                {partnerSide && thread.status === "accepted" && <button className="btn btn-outline btn-sm" onClick={() => setStatus("done")}><CheckCheck size={14} /> Mark completed</button>}
                {!partnerSide && ["open", "accepted"].includes(thread.status) && <button className="btn btn-outline btn-sm" onClick={() => setStatus("cancelled")}>Cancel request</button>}
              </div>
            </header>
            <div className={c.messages}>
              {thread.messages.map((m) => (
                <div key={m.id} className={`${c.msg} ${m.mine ? c.mine : ""}`}>
                  {!m.mine && <span className="tiny strong">{m.sender_name}</span>}
                  <p>{m.body}</p>
                  <span className="tiny muted">{new Date(m.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                </div>
              ))}
              <div ref={endRef} />
            </div>
            <form className={c.reply} onSubmit={send}>
              <textarea className="textarea" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply…" maxLength={4000} aria-label="Reply"
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(e); }} id="thread-reply" />
              <button className="btn btn-primary" disabled={busy || !text.trim()} id="thread-send"><Send size={16} /> Send</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
