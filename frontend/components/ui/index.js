"use client";

import { useEffect, useRef } from "react";
import { Star, X } from "lucide-react";
import { initials } from "@/lib/format";
import s from "./ui.module.css";

export function Modal({ open, onClose, title, subtitle, width = 520, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={s.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={s.modal} style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title}>
        <div className={s.modalHead}>
          <div>
            <h3 style={{ fontSize: 20 }}>{title}</h3>
            {subtitle && <p className="muted small" style={{ marginTop: 4 }}>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className={s.modalBody}>{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({ icon: Icon, title, subtitle, children }) {
  return (
    <div className={`${s.pageHead} fade-up`}>
      <div>
        <h1>
          {Icon && <Icon size={24} />} {title}
        </h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  );
}

export function Empty({ icon: Icon, title, text, children }) {
  return (
    <div className={`card ${s.empty}`}>
      {Icon && <Icon size={40} strokeWidth={1.5} />}
      <h3 style={{ fontSize: 17 }}>{title}</h3>
      {text && <p className="muted" style={{ maxWidth: 420 }}>{text}</p>}
      {children}
    </div>
  );
}

export function Stat({ icon: Icon, value, label, tone }) {
  return (
    <div className={`card ${s.stat}`}>
      <span className={s.statIcon} style={tone ? { background: `${tone}18`, color: tone } : undefined}>
        <Icon size={20} />
      </span>
      <div>
        <div className={s.statValue}>{value}</div>
        <div className="muted small">{label}</div>
      </div>
    </div>
  );
}

const HUES = ["#22a087", "#1e3a5c", "#c76b4a", "#6e56cf", "#2b4f78", "#b07a4f", "#33543f", "#d9a441"];
export function Avatar({ name, size = 44 }) {
  const hue = HUES[[...(name || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  return (
    <span className={s.avatar} style={{ width: size, height: size, fontSize: size * 0.36, background: hue }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Stars({ value, count }) {
  if (!value) return <span className="badge badge-violet">New</span>;
  return (
    <span className={s.stars}>
      <Star size={14} /> {value.toFixed(1)}
      {count != null && <span className="muted" style={{ fontWeight: 400 }}>({count})</span>}
    </span>
  );
}

export function Reveal({ as: Tag = "div", delay = 0, className = "", children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("in");
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}
