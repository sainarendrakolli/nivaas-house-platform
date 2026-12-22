"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarCheck, Send } from "lucide-react";
import { Modal } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";

const slugOf = (p) => p?.slug || p?.id;

/** item: { type, id, title, url } — what the enquiry is about (a home, plot, product…). */
export function EnquiryModal({ open, onClose, to, subject, defaultMessage = "", item, kind = "enquiry" }) {
  const { user } = useAuth();
  const { startThread } = useStore();
  const toast = useToast();
  const [message, setMessage] = useState(defaultMessage);
  const [phone, setPhone] = useState(user?.phone || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await startThread({
        provider: slugOf(to), kind, subject: (subject || `Enquiry for ${to?.name}`).slice(0, 160), message, phone,
        item_type: item?.type || "", item_id: item?.id ? String(item.id) : "", item_title: item?.title || "", item_url: item?.url || "",
      });
      toast(`Sent to ${to?.name}. Their reply will appear in Messages.`);
      setMessage(defaultMessage);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`${kind === "job" ? "Hire" : "Contact"} ${to?.name || ""}`} subtitle={subject}>
      <form className="stack" onSubmit={send}>
        <div className="field">
          <label className="label" htmlFor="enq-msg">Message</label>
          <textarea id="enq-msg" className="textarea" value={message} onChange={(e) => setMessage(e.target.value)} required maxLength={4000} placeholder="Hi, I'm interested in…" />
        </div>
        <div className="field">
          <label className="label" htmlFor="enq-phone">Your phone (shared with them)</label>
          <input id="enq-phone" className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={15} />
        </div>
        {error && <p className="error-text small">{error}</p>}
        <button className="btn btn-primary" id="enq-send" disabled={busy}>
          <Send size={16} /> {busy ? "Sending…" : kind === "job" ? "Send job request" : "Send enquiry"}
        </button>
        <p className="muted tiny">Replies arrive in <Link href="/dashboard/messages">Messages</Link> and by email.</p>
      </form>
    </Modal>
  );
}

const SLOTS = ["10:00 AM", "11:30 AM", "1:00 PM", "3:00 PM", "4:30 PM", "6:00 PM"];
const KIND = { Consultation: "consultation", "Site visit": "site_visit", "Painter visit": "painter_visit" };

export function BookingModal({ open, onClose, provider, kind = "Consultation", note, item }) {
  const { user } = useAuth();
  const { startThread } = useStore();
  const toast = useToast();
  const days = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i + 1);
        return d;
      }),
    []
  );
  const [day, setDay] = useState(0);
  const [slot, setSlot] = useState(null);
  const [mode, setMode] = useState(kind === "Site visit" ? "Site visit" : "In person");
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState(user?.phone || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    const d = days[day];
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setBusy(true);
    setError("");
    try {
      await startThread({
        provider: slugOf(provider), kind: KIND[kind] || "consultation", subject: `${kind}${note ? ` · ${note}` : ""}`.slice(0, 160),
        message: message.trim() || `I'd like to book a ${kind.toLowerCase()}${mode.toLowerCase() !== kind.toLowerCase() ? ` (${mode.toLowerCase()})` : ""} on ${d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} at ${slot}.`,
        preferred_date: iso, preferred_time: `${slot} · ${mode}`, phone,
        item_type: item?.type || "", item_id: item?.id ? String(item.id) : "", item_title: item?.title || "", item_url: item?.url || "",
      });
      toast(`${kind} requested with ${provider.name}. You'll get their confirmation in Messages.`);
      setSlot(null);
      setMessage("");
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Book ${kind.toLowerCase()}`} subtitle={provider ? `with ${provider.name}${note ? ` · ${note}` : ""}` : ""} width={560}>
      <div className="stack">
        <div>
          <p className="label" style={{ marginBottom: 8 }}>Preferred day</p>
          <div className="row" style={{ overflowX: "auto", paddingBottom: 4 }}>
            {days.map((d, i) => (
              <button
                key={i}
                className={`chip ${day === i ? "active" : ""}`}
                style={{ height: 58, flexDirection: "column", gap: 0, minWidth: 64, justifyContent: "center" }}
                onClick={() => setDay(i)}
              >
                <span className="tiny">{d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
                <strong>{d.getDate()}</strong>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="label" style={{ marginBottom: 8 }}>Preferred time</p>
          <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            {SLOTS.map((t) => (
              <button key={t} className={`chip ${slot === t ? "active" : ""}`} style={{ justifyContent: "center" }} onClick={() => setSlot(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="row wrap">
          {(kind === "Site visit" ? ["Site visit", "Video call"] : ["In person", "Video call", "Site visit"]).map((m) => (
            <button key={m} className={`chip ${mode === m ? "active" : ""}`} onClick={() => setMode(m)}>
              {m}
            </button>
          ))}
        </div>
        <div className="field">
          <label className="label" htmlFor="book-msg">Note (optional)</label>
          <textarea id="book-msg" className="textarea" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} placeholder="Anything they should know?" />
        </div>
        <div className="field">
          <label className="label" htmlFor="book-phone">Your phone</label>
          <input id="book-phone" className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={15} />
        </div>
        {error && <p className="error-text small">{error}</p>}
        <button className="btn btn-primary" disabled={!slot || busy} onClick={confirm} id="booking-confirm">
          <CalendarCheck size={16} /> {busy ? "Sending…" : `Request ${slot ? `${slot} slot` : "booking"}`}
        </button>
        <p className="muted tiny">This is a request: {provider?.name} confirms or suggests another time in Messages.</p>
      </div>
    </Modal>
  );
}
