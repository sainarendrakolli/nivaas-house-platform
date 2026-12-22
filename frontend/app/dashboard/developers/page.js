"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BadgeCheck, Briefcase, MapPin, Phone, Search, Users } from "lucide-react";
import PropertyArt from "@/components/art/PropertyArt";
import { EnquiryModal } from "@/components/dash/Modals";
import { Logo, PhotoStrip } from "@/components/dash/ProviderBits";
import { Empty, PageHeader, Stars } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { kmLabel } from "@/lib/format";
import { locName } from "@/lib/hooks";
import { useProviders } from "@/lib/providers";
import s from "../dashboard.module.css";

export default function Developers() {
  const { build } = useStore();
  const { items, loading, error } = useProviders({ group: "developer" });
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("All");
  const [sort, setSort] = useState("distance");
  const [contact, setContact] = useState(null);

  const tags = ["All", ...new Set(items.flatMap((d) => d.tags))];
  const list = useMemo(() => {
    const l = items.filter((d) => (tag === "All" || d.tags.includes(tag)) && `${d.name} ${d.bio} ${d.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
    return sort === "rating" ? [...l].sort((a, b) => b.rating - a.rating) : l;
  }, [items, q, tag, sort]);

  return (
    <>
      <PageHeader icon={Users} title="Builder selection" subtitle="Verified developers near you. Open a profile to walk through homes they've built." />
      <div className={s.filters}>
        <div className={s.search}>
          <Search size={16} />
          <input className="input" placeholder="Search developers…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search developers" />
        </div>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="distance">Nearest first</option>
          <option value="rating">Top rated</option>
        </select>
      </div>
      <div className="row wrap" style={{ marginBottom: 18, gap: 8 }}>
        {tags.map((t) => (
          <button key={t} className={`chip ${tag === t ? "active" : ""}`} onClick={() => setTag(t)}>{t}</button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 300 }} />)}</div>
      ) : error ? (
        <Empty icon={Users} title="Couldn't load developers" text={error} />
      ) : list.length === 0 ? (
        <Empty icon={Users} title="No developers found" text="Try another speciality." />
      ) : (
        <div className="grid grid-2">
          {list.map((d, i) => (
            <article key={d.id} className="card card-hover card-pad stack fade-up" style={{ animationDelay: `${i * 50}ms`, borderColor: build.developerId === d.id ? "var(--teal)" : undefined }}>
              <div className="row" style={{ alignItems: "flex-start", gap: 14 }}>
                <Logo src={d.logo} name={d.name} size={64} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <h3 style={{ fontSize: 19 }}>{d.name}</h3>
                    <BadgeCheck size={17} style={{ color: "var(--teal)" }} aria-label="Verified" />
                  </div>
                  <Stars value={d.rating} count={d.reviews ? `${d.reviews} reviews` : undefined} />
                  <div className="row tiny muted" style={{ gap: 12, marginTop: 4, flexWrap: "wrap" }}>
                    <span className="row" style={{ gap: 4 }}><MapPin size={13} /> {locName(d.locality)} · {kmLabel(d.distance)}</span>
                    <span className="row" style={{ gap: 4 }}><Briefcase size={13} /> {d.years}+ yrs{d.projects ? ` · ${d.projects} projects` : ""}</span>
                  </div>
                </div>
              </div>
              <div className="row wrap" style={{ gap: 6 }}>
                {d.tags.map((t) => <span key={t} className="tag">{t}</span>)}
              </div>
              <p className="muted small" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{d.bio}</p>
              {d.photos.length > 0 ? (
                <PhotoStrip photos={d.photos} height={52} onOpen={() => {}} />
              ) : d.portfolio.length > 0 && (
                <div>
                  <p className="muted tiny" style={{ marginBottom: 6 }}>Recent projects</p>
                  <div className={s.thumbs}>
                    {d.portfolio.slice(0, 4).map((p) => (
                      <div key={p.id} title={p.title}><PropertyArt kind={p.kind} seed={p.id} height={52} /></div>
                    ))}
                  </div>
                </div>
              )}
              <hr className="divider" />
              <div className="row">
                <Link href={`/dashboard/developers/${d.id}`} className="btn btn-primary btn-sm" id={`dev-${d.id}`}>View profile</Link>
                <button className="btn btn-outline btn-sm" onClick={() => setContact(d)}><Phone size={14} /> Contact</button>
                {d.priceBand && <span className="muted tiny" style={{ marginLeft: "auto" }}>{d.priceBand}</span>}
              </div>
            </article>
          ))}
        </div>
      )}
      <EnquiryModal open={!!contact} onClose={() => setContact(null)} to={contact && { ...contact, type: "developer" }} subject="Enquiry about building my home" defaultMessage="Hi, I'm planning to build a home and would like a quote." />
    </>
  );
}
