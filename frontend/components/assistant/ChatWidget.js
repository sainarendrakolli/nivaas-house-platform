"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { Bot, MessageCircleQuestion, RotateCcw, Send, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useAuth, isPartner } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { assistantApi } from "@/lib/api";
import c from "./chat.module.css";

const KEY = "nivaas.chat";
const HIDE_ON = ["/login", "/register", "/forgot-password", "/reset-password"];

function suggestionsFor(path, partner) {
  if (partner) return ["How do I get the Verified badge?", "How do I add room photos for the walkthrough?", "How do requirements and proposals work?", "Can my staff use our account?"];
  if (path.startsWith("/dashboard/lands")) return ["What should I check before buying land?", "Plots under 80 lakh", "How do I add my plot to my build?"];
  if (path.startsWith("/dashboard/budget")) return ["How is the budget estimate calculated?", "What are today's cement and steel rates?", "How accurate is the estimate?"];
  if (path.startsWith("/dashboard/homes")) return ["3 BHK apartments ready to move", "What should I check before buying a flat?", "How do I book a site visit?"];
  if (path.startsWith("/dashboard/interiors")) return ["How do I book an interior designer?", "Show modular kitchen designers", "Do you sell furniture?"];
  if (path.startsWith("/dashboard")) return ["How does Build a home work?", "Find plots in Kondapur", "How do I pay for orders?", "What does Verified mean?"];
  return ["What is Nivaas?", "How do I register as a developer?", "Is Nivaas free?", "Which areas of Hyderabad do you cover?"];
}

/** Minimal, safe markdown: paragraphs, "- " bullets, **bold**, [text](url) and [n] citations. */
function Rich({ text, sources, onNav }) {
  const inline = (s, key) => {
    const out = [];
    const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\[(\d+)\]/g;
    let last = 0;
    let m;
    let i = 0;
    while ((m = re.exec(s))) {
      if (m.index > last) out.push(s.slice(last, m.index));
      if (m[1]) out.push(<strong key={`${key}b${i}`}>{m[1]}</strong>);
      else if (m[2]) {
        const url = m[3];
        if (url.startsWith("/")) out.push(<a key={`${key}l${i}`} href={url} onClick={(e) => { e.preventDefault(); onNav(url); }}>{m[2]}</a>);
        else if (/^https?:\/\//.test(url)) out.push(<a key={`${key}l${i}`} href={url} target="_blank" rel="noopener noreferrer">{m[2]}</a>);
        else out.push(m[2]);
      } else if (m[4]) {
        const src = sources?.find((x) => x.n === +m[4]);
        out.push(
          src?.url ? (
            <a key={`${key}c${i}`} className={c.cite} href={src.url} title={src.title} onClick={(e) => { e.preventDefault(); onNav(src.url); }}>{m[4]}</a>
          ) : (
            <span key={`${key}c${i}`} className={c.cite}>{m[4]}</span>
          )
        );
      }
      last = re.lastIndex;
      i++;
    }
    if (last < s.length) out.push(s.slice(last));
    return out;
  };
  const blocks = [];
  let list = null;
  text.split("\n").forEach((line, i) => {
    const t = line.trim();
    const bullet = /^([-*•]|\d+[.)])\s+/.exec(t);
    if (bullet) {
      list ||= [];
      list.push(<li key={i}>{inline(t.slice(bullet[0].length), i)}</li>);
      return;
    }
    if (list) {
      blocks.push(<ul key={`u${i}`}>{list}</ul>);
      list = null;
    }
    if (t) blocks.push(<p key={i}>{inline(t.replace(/^#+\s*/, ""), i)}</p>);
  });
  if (list) blocks.push(<ul key="uend">{list}</ul>);
  return <>{blocks}</>;
}

export default function ChatWidget() {
  const path = usePathname() || "/";
  const router = useRouter();
  const { user } = useAuth();
  const { locality } = useLocation();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const partner = !!user && isPartner(user);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY));
      if (Array.isArray(saved)) setMsgs(saved);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-30)));
    } catch {}
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs]);
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (HIDE_ON.some((p) => path.startsWith(p))) return null;

  const ask = async (q) => {
    q = q.trim();
    if (!q || busy) return;
    const history = msgs.slice(-6).map((m) => ({ role: m.role, content: m.text }));
    setMsgs((l) => [...l, { role: "user", text: q }]);
    setText("");
    setBusy(true);
    try {
      const r = await assistantApi.chat({ message: q, history, page: path, locality: locality?.name || "" });
      setMsgs((l) => [...l, { role: "assistant", text: r.answer, sources: r.sources, id: r.id, mode: r.mode }]);
    } catch (e) {
      setMsgs((l) => [...l, { role: "assistant", text: e.status === 429 ? "You're asking quickly. Please wait a few seconds and try again." : e.message || "Something went wrong. Try again.", error: true }]);
    } finally {
      setBusy(false);
    }
  };
  const nav = (url) => {
    const needsLogin = url.startsWith("/dashboard") && !user;
    router.push(needsLogin ? `/login?next=${encodeURIComponent(url.split("#")[0])}` : url);
    if (window.innerWidth < 640) setOpen(false);
  };
  const rate = (m, helpful) => {
    assistantApi.feedback(m.id, helpful).catch(() => {});
    setMsgs((l) => l.map((x) => (x === m ? { ...x, rated: helpful ? "up" : "down" } : x)));
  };

  return (
    <>
      {!open && (
        <button className={`${c.fab} ${/\/(messages|inbox)/.test(path) ? c.fabHigh : ""}`} onClick={() => setOpen(true)} aria-label="Ask the Nivaas assistant" id="chat-open">
          <MessageCircleQuestion size={22} />
          <span>Ask Nivaas</span>
        </button>
      )}
      <aside className={`${c.panel} ${open ? c.open : ""}`} aria-label="Nivaas assistant" aria-hidden={!open}>
        <header className={c.head}>
          <span className={c.avatar}><Bot size={18} /></span>
          <div style={{ flex: 1 }}>
            <strong>Nivaas assistant</strong>
            <div className="tiny" style={{ opacity: 0.85 }}>Answers from Nivaas guides and live listings</div>
          </div>
          {msgs.length > 0 && <button className={c.headBtn} onClick={() => setMsgs([])} aria-label="New conversation" title="New conversation"><RotateCcw size={16} /></button>}
          <button className={c.headBtn} onClick={() => setOpen(false)} aria-label="Close assistant" id="chat-close"><X size={18} /></button>
        </header>

        <div className={c.body}>
          {msgs.length === 0 && (
            <div className={c.welcome}>
              <p><strong>Hi{user?.name ? ` ${user.name.split(" ")[0]}` : ""}! I can help you find homes, plots and partners on Nivaas, or explain how things work.</strong></p>
              <div className={c.suggest}>
                {suggestionsFor(path, partner).map((s) => (
                  <button key={s} onClick={() => ask(s)}>{s}</button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`${c.msg} ${m.role === "user" ? c.user : c.bot} ${m.error ? c.err : ""}`}>
              {m.role === "user" ? <p>{m.text}</p> : <Rich text={m.text} sources={m.sources} onNav={nav} />}
              {m.sources?.length > 0 && (
                <div className={c.sources}>
                  {m.sources.map((s) => (
                    <Fragment key={s.n}>
                      {s.url ? (
                        <a href={s.url} onClick={(e) => { e.preventDefault(); nav(s.url); }} title={s.title}><span>{s.n}</span> {s.title}</a>
                      ) : (
                        <span title={s.title}><span>{s.n}</span> {s.title}</span>
                      )}
                    </Fragment>
                  ))}
                </div>
              )}
              {m.role === "assistant" && m.id && (
                <div className={c.rate}>
                  <button className={m.rated === "up" ? c.on : ""} onClick={() => rate(m, true)} aria-label="Helpful" disabled={!!m.rated}><ThumbsUp size={13} /></button>
                  <button className={m.rated === "down" ? c.on : ""} onClick={() => rate(m, false)} aria-label="Not helpful" disabled={!!m.rated}><ThumbsDown size={13} /></button>
                </div>
              )}
            </div>
          ))}
          {busy && (
            <div className={`${c.msg} ${c.bot}`}>
              <span className={c.typing}><i /><i /><i /></span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form className={c.form} onSubmit={(e) => { e.preventDefault(); ask(text); }}>
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={800}
            placeholder="Ask about homes, plots, costs, partners…"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(text);
              }
            }}
            aria-label="Your question"
            id="chat-input"
          />
          <button disabled={busy || !text.trim()} aria-label="Send" id="chat-send"><Send size={17} /></button>
        </form>
        <p className={c.note}>AI can make mistakes. Check details with the partner before paying. {!user && <Link href="/register">Register</Link>}</p>
      </aside>
    </>
  );
}
