"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CalendarDays, Heart, LayoutGrid, Map as MapIcon, MapPin, Search } from "lucide-react";
import { MapView } from "@/components/map";
import PropertyArt from "@/components/art/PropertyArt";
import { Empty, PageHeader } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { propertySummary } from "@/lib/data/catalog";
import { inr, kmLabel, num } from "@/lib/format";
import { locName, useNear } from "@/lib/hooks";
import s from "../dashboard.module.css";

const BUDGETS = [
  ["all", "Any budget"],
  ["0-8000000", "Under ₹80 L"],
  ["8000000-15000000", "₹80 L – 1.5 Cr"],
  ["15000000-99999999999", "Above ₹1.5 Cr"],
];

export default function Homes() {
  const { catalog, inWish, toggleWish } = useStore();
  const { locality, dist, byDistance } = useNear();
  const [kind, setKind] = useState("All");
  const [bhk, setBhk] = useState(0);
  const [budget, setBudget] = useState("all");
  const [ready, setReady] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("distance");
  const [view, setView] = useState("cards");
  const router = useRouter();

  const list = useMemo(() => {
    const [lo, hi] = budget === "all" ? [0, Infinity] : budget.split("-").map(Number);
    let l = catalog.properties
      .map((p) => ({ ...p, sum: propertySummary(p) }))
      .filter(
        (p) =>
          (kind === "All" || p.kind === kind) &&
          (!bhk || p.sum.bhks.includes(bhk)) &&
          p.sum.priceMin <= hi &&
          p.sum.priceMax >= lo &&
          (!ready || p.possession === "Ready to move") &&
          `${p.title} ${locName(p.locality)}`.toLowerCase().includes(q.toLowerCase())
      );
    if (sort === "distance") l = byDistance(l);
    if (sort === "price") l.sort((a, b) => a.sum.priceMin - b.sum.priceMin);
    if (sort === "available") l.sort((a, b) => b.sum.available - a.sum.available);
    return l;
  }, [catalog.properties, kind, bhk, budget, ready, q, sort, byDistance]);

  return (
    <>
      <PageHeader icon={Building2} title="Buy a home" subtitle={`Apartments, villas and independent houses around ${locality.name}.`} />
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        {["All", "Apartment", "Villa", "Independent house"].map((k) => (
          <button key={k} className={`chip ${kind === k ? "active" : ""}`} onClick={() => setKind(k)} id={`kind-${k.split(" ")[0].toLowerCase()}`}>{k === "All" ? "All homes" : `${k}s`}</button>
        ))}
        <span style={{ width: 1, background: "var(--border)", alignSelf: "stretch" }} />
        {[0, 2, 3, 4].map((b) => (
          <button key={b} className={`chip ${bhk === b ? "active" : ""}`} onClick={() => setBhk(b)}>{b ? `${b} BHK` : "Any BHK"}</button>
        ))}
      </div>
      <div className={s.filters}>
        <div className={s.search}>
          <Search size={16} />
          <input className="input" placeholder="Search projects or localities…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search homes" />
        </div>
        <select className="select" value={budget} onChange={(e) => setBudget(e.target.value)} aria-label="Budget">
          {BUDGETS.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="distance">Nearest first</option>
          <option value="price">Price: low to high</option>
          <option value="available">Most units available</option>
        </select>
        <label className="row small" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={ready} onChange={(e) => setReady(e.target.checked)} /> Ready to move
        </label>
        <div className="row" style={{ gap: 4, marginLeft: "auto" }} role="group" aria-label="View">
          <button className={`chip ${view === "cards" ? "active" : ""}`} onClick={() => setView("cards")} id="view-cards"><LayoutGrid size={14} /> Cards</button>
          <button className={`chip ${view === "map" ? "active" : ""}`} onClick={() => setView("map")} id="view-map"><MapIcon size={14} /> Map</button>
        </div>
      </div>

      {list.length === 0 ? (
        <Empty icon={Building2} title={catalog.properties.length ? "No homes match these filters" : "No homes listed yet"} text={catalog.properties.length ? "Widen the budget or BHK to see more." : "Developers add homes for sale from their Nivaas portal. Check back soon."} />
      ) : view === "map" ? (
        <MapView
          height={560}
          onOpen={(m) => router.push(m.href)}
          markers={list.map((p) => ({ id: p.id, lat: p.pin?.lat, lng: p.pin?.lng, title: p.title, subtitle: `${p.kind} · ${locName(p.locality)} · from ${inr(p.sum.priceMin)}`, href: `/dashboard/homes/${p.id}`, color: "#1e3a5c" }))}
        />
      ) : (
        <div className="grid grid-3">
          {list.map((p, i) => (
            <article key={p.id} className={`card card-hover ${s.gridCard} fade-up`} style={{ animationDelay: `${i * 40}ms` }}>
              <div style={{ position: "relative" }}>
                {p.photos?.length ? <img src={p.photos[0].image} alt={p.title} style={{ width: "100%", height: 180, objectFit: "cover", display: "block" }} /> : <PropertyArt kind={p.kind} seed={p.id} height={180} floors={p.towers[0].floors.length} />}
                <div className={s.mediaTop}>
                  <span className={`badge ${p.possession === "Ready to move" ? "badge-solid" : "badge-navy"}`}>{p.possession}</span>
                  <button className={`icon-btn ${inWish("property", p.id) ? "on" : ""}`} onClick={() => toggleWish("property", p.id)} aria-label="Save to wishlist">
                    <Heart size={16} fill={inWish("property", p.id) ? "currentColor" : "none"} />
                  </button>
                </div>
                {p.dev && <span className="badge" style={{ position: "absolute", bottom: 12, left: 12, background: "#fff" }}>by {p.dev.name}</span>}
              </div>
              <div className={s.gridCardBody}>
                <div className="row-between">
                  <h3 style={{ fontSize: 18 }}>{p.title}</h3>
                  <span className="tag">{p.kind}</span>
                </div>
                <span className="row muted small" style={{ gap: 5 }}>
                  <MapPin size={14} /> {locName(p.locality)} · <span style={{ color: "var(--teal-600)", fontWeight: 600 }}>{kmLabel(dist(p.locality))}</span>
                </span>
                <div className="price" style={{ fontSize: 20, color: "var(--navy)" }}>
                  {inr(p.sum.priceMin)}{p.sum.priceMax > p.sum.priceMin ? ` – ${inr(p.sum.priceMax)}` : ""}
                </div>
                <div className="row wrap muted small" style={{ gap: 12 }}>
                  <span>{p.sum.bhks.join(", ")} BHK</span>
                  <span>{num(p.sum.sqftMin)}{p.sum.sqftMax > p.sum.sqftMin ? `–${num(p.sum.sqftMax)}` : ""} sq ft</span>
                  <span className="row" style={{ gap: 4 }}><CalendarDays size={13} /> {p.towers[0].floors.length > 1 ? `${p.towers.length} tower${p.towers.length > 1 ? "s" : ""}` : "Independent"}</span>
                </div>
                <div className="row-between" style={{ marginTop: "auto", paddingTop: 6 }}>
                  <span className={`badge ${p.sum.available ? "" : "badge-rose"}`}>{p.sum.available ? `${p.sum.available} of ${p.sum.total} available` : "Sold out"}</span>
                  <Link href={`/dashboard/homes/${p.id}`} className="btn btn-primary btn-sm" id={`home-${p.id}`}>View home</Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
