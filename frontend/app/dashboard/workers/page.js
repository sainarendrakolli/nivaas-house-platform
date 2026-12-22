"use client";

import { useEffect, useState } from "react";
import { Briefcase, HardHat, Languages, MapPin, MessageSquare, Search } from "lucide-react";
import { EnquiryModal } from "@/components/dash/Modals";
import { Avatar, Empty, PageHeader, Stars } from "@/components/ui";
import { providersApi } from "@/lib/api";
import { kmLabel } from "@/lib/format";
import { locName } from "@/lib/hooks";
import { useProviders } from "@/lib/providers";
import s from "../dashboard.module.css";

export default function Workers() {
  const [trades, setTrades] = useState([]);
  const [trade, setTrade] = useState("worker");
  const [onlyFree, setOnlyFree] = useState(false);
  const [q, setQ] = useState("");
  const [hire, setHire] = useState(null);
  const all = useProviders({ group: "worker" });
  const { items, loading, error } = useProviders({ group: "worker", category: trade, available: onlyFree ? "1" : "" });

  useEffect(() => {
    providersApi.categories("worker").then((c) => setTrades(c.filter((x) => x.parent))).catch(() => {});
  }, []);

  const counts = all.items.reduce((m, w) => ({ ...m, [w.category]: (m[w.category] || 0) + 1 }), {});
  const list = items.filter((w) => w.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader icon={HardHat} title="Workers" subtitle="Verified skilled workers near your site, by trade. Developers hire from here too." />
      <div className="row wrap" style={{ gap: 8, marginBottom: 16 }}>
        <button className={`chip ${trade === "worker" ? "active" : ""}`} onClick={() => setTrade("worker")}>All · {all.count}</button>
        {trades.map((t) => (
          <button key={t.code} className={`chip ${trade === t.code ? "active" : ""}`} onClick={() => setTrade(t.code)} id={`trade-${t.code}`}>
            {t.name} · {counts[t.code] || 0}
          </button>
        ))}
      </div>
      <div className={s.filters}>
        <div className={s.search}>
          <Search size={16} />
          <input className="input" placeholder="Search by name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search workers" />
        </div>
        <label className="row small" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} /> Available now
        </label>
      </div>
      {loading ? (
        <div className="grid grid-3">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton" style={{ height: 210 }} />)}</div>
      ) : error ? (
        <Empty icon={HardHat} title="Couldn't load workers" text={error} />
      ) : list.length === 0 ? (
        <Empty icon={HardHat} title="No workers match" />
      ) : (
        <div className="grid grid-3">
          {list.map((w, i) => (
            <article key={w.id} className="card card-hover card-pad stack fade-up" style={{ gap: 10, animationDelay: `${Math.min(i, 12) * 30}ms` }}>
              <div className="row" style={{ gap: 12 }}>
                <Avatar name={w.name} size={48} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong>{w.name}</strong>
                  <div className="muted tiny">{w.trade}</div>
                </div>
                <span className={`badge ${w.available ? "" : "badge-amber"}`}>{w.available ? "Available" : "Busy"}</span>
              </div>
              <div className="row-between small">
                <Stars value={w.rating} count={w.reviews || undefined} />
                {w.dailyRate ? <span><strong className="price">₹{w.dailyRate}</strong><span className="muted">/day</span></span> : null}
              </div>
              <div className="stack muted tiny" style={{ gap: 4 }}>
                <span className="row" style={{ gap: 6 }}><MapPin size={13} /> {locName(w.locality)} · {kmLabel(w.distance)}</span>
                <span className="row" style={{ gap: 6 }}><Briefcase size={13} /> {w.years} yrs experience</span>
                {w.languages.length > 0 && <span className="row" style={{ gap: 6 }}><Languages size={13} /> {w.languages.join(", ")}</span>}
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setHire(w)}><MessageSquare size={14} /> Request to hire</button>
            </article>
          ))}
        </div>
      )}
      <EnquiryModal kind="job" open={!!hire} onClose={() => setHire(null)} to={hire && { slug: hire.id, name: hire.name }} subject={hire && `${hire.trade} work`} defaultMessage="Hi, I need help at my site. Are you available next week?" />
    </>
  );
}
