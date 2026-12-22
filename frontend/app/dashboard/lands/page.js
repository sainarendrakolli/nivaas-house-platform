"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, Heart, LayoutGrid, Map, Map as MapIcon, MapPin, Navigation, Ruler, Search, Share2, User } from "lucide-react";
import { MapView } from "@/components/map";
import PropertyArt from "@/components/art/PropertyArt";
import { EnquiryModal } from "@/components/dash/Modals";
import LocalityPicker from "@/components/LocalityPicker";
import { Empty, Modal, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { Cover, Gallery } from "@/components/ui/Photos";
import { daysAgo, inr, kmLabel, num } from "@/lib/format";
import { locName, useNear } from "@/lib/hooks";
import s from "../dashboard.module.css";

const PRICES = [
  ["all", "All prices"],
  ["0-5000000", "Under ₹50 L"],
  ["5000000-15000000", "₹50 L – 1.5 Cr"],
  ["15000000-999999999", "Above ₹1.5 Cr"],
];

export default function Lands() {
  const { locality, dist, byDistance } = useNear();
  const { inWish, toggleWish, build, setBuild, catalog } = useStore();
  const [gallery, setGallery] = useState(null);
  const [view, setView] = useState("cards");
  const toast = useToast();
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [price, setPrice] = useState("all");
  const [open, setOpen] = useState(null);
  const [contact, setContact] = useState(null);
  const [pick, setPick] = useState(false);
  const [own, setOwn] = useState(false);
  const [plot, setPlot] = useState(build.ownPlot || 200);

  const list = useMemo(() => {
    const [lo, hi] = price === "all" ? [0, Infinity] : price.split("-").map(Number);
    return byDistance(catalog.lands).filter(
      (l) =>
        (type === "all" || l.type === type) &&
        l.price >= lo &&
        l.price <= hi &&
        `${l.title} ${locName(l.locality)} ${l.tags.join(" ")} ${l.seller || ""}`.toLowerCase().includes(q.toLowerCase())
    );
  }, [byDistance, catalog.lands, q, type, price]);

  return (
    <>
      <PageHeader icon={Map} title="Find your perfect land" subtitle="Plots for sale near your chosen locality, nearest first.">
        <button className="btn btn-outline" onClick={() => setOwn(true)} id="own-plot">
          <Ruler size={16} /> I already own land
        </button>
      </PageHeader>

      <div className={s.locStrip}>
        <div className="row">
          <span className="icon-btn" style={{ background: "#fff", borderColor: "transparent", color: "var(--teal)" }}>
            <Navigation size={16} />
          </span>
          <div>
            <div className="strong small">Showing lands near {locality.name}</div>
            <div className="muted tiny">Hyderabad, Telangana</div>
          </div>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => setPick(true)}>
          <MapPin size={14} /> Change location
        </button>
      </div>

      <div className={s.filters}>
        <div className={s.search}>
          <Search size={16} />
          <input className="input" placeholder="Search by locality, title or feature…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search lands" />
        </div>
        <select className="select" value={type} onChange={(e) => setType(e.target.value)} aria-label="Land type">
          <option value="all">All types</option>
          <option>Residential</option>
          <option>Commercial</option>
          <option>Agricultural</option>
        </select>
        <select className="select" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price">
          {PRICES.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <div className="row" style={{ gap: 4, marginLeft: "auto" }} role="group" aria-label="View">
          <button className={`chip ${view === "cards" ? "active" : ""}`} onClick={() => setView("cards")} id="view-cards"><LayoutGrid size={14} /> Cards</button>
          <button className={`chip ${view === "map" ? "active" : ""}`} onClick={() => setView("map")} id="view-map"><MapIcon size={14} /> Map</button>
        </div>
      </div>
      <p className="muted small" style={{ marginBottom: 14 }}>Showing {list.length} plots</p>

      {list.length === 0 ? (
        <Empty icon={Map} title={catalog.lands.length ? "No plots match" : "No plots listed yet"} text={catalog.lands.length ? "Try a different price range or type." : "Land sellers and owners add plots from Nivaas. Selling your own? Use Sell my land."} />
      ) : view === "map" ? (
        <MapView
          height={560}
          onOpen={(m) => {
            setView("cards");
            setTimeout(() => document.getElementById(m.id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
          }}
          markers={list.map((l) => ({ id: l.id, lat: l.pin?.lat, lng: l.pin?.lng, title: l.title, subtitle: `${l.areaSqyd} sq yd · ${locName(l.locality)} · ${inr(l.price)}`, href: "#", color: "#22a087" }))}
        />
      ) : (
        <div className="stack">
          {list.map((l, i) => {
            const chosen = build.landId === l.id;
            return (
              <article key={l.id} className={`card card-hover ${s.listCard} fade-up`} style={{ animationDelay: `${i * 50}ms`, borderColor: chosen ? "var(--teal)" : undefined }}>
                <div className={s.listMedia}>
                  <Cover photos={l.photos} height="100%" alt={l.title} onOpen={() => setGallery(l)} fallback={<PropertyArt kind={l.type} seed={l.id} />} />
                  <div className={s.mediaTop}>
                    {l.featured ? <span className="badge badge-solid">Featured</span> : <span />}
                    <span className={s.pill}>{daysAgo(l.days)}</span>
                  </div>
                  <div className={s.mediaBottom}>
                    <button className={`icon-btn ${inWish("land", l.id) ? "on" : ""}`} onClick={() => toggleWish("land", l.id)} aria-label="Save to wishlist">
                      <Heart size={16} fill={inWish("land", l.id) ? "currentColor" : "none"} />
                    </button>
                    <button
                      className="icon-btn"
                      aria-label="Copy link"
                      onClick={() => {
                        navigator.clipboard?.writeText(`${location.origin}/dashboard/lands#${l.id}`);
                        toast("Link copied");
                      }}
                    >
                      <Share2 size={16} />
                    </button>
                  </div>
                </div>
                <div className={s.listBody} id={l.id}>
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div>
                      <h3 style={{ fontSize: 19 }}>{l.title}</h3>
                      <div className="row small muted" style={{ gap: 6, marginTop: 4 }}>
                        <MapPin size={14} /> {locName(l.locality)} · <span style={{ color: "var(--teal-600)", fontWeight: 600 }}>{kmLabel(dist(l.locality))}</span>
                      </div>
                    </div>
                    <span className="badge badge-navy">{l.type}</span>
                  </div>
                  <div className="row" style={{ gap: 24, alignItems: "flex-end" }}>
                    <div>
                      <div className={s.bigPrice}>{inr(l.price)}</div>
                      <div className="muted tiny">{inr(l.price / l.areaSqyd, { compact: false })}/sq yd</div>
                    </div>
                    <div className="row small">
                      <Ruler size={16} className="muted" /> <strong>{num(l.areaSqyd)}</strong> sq yd
                    </div>
                  </div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <span className="tag">{l.facing} facing</span>
                    <span className="tag">{l.road}</span>
                    {l.tags.map((t) => (
                      <span key={t} className="tag">{t}</span>
                    ))}
                  </div>
                  {l.description && <p className="muted small" style={{ margin: 0 }}>{l.description}</p>}
                  <button className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", paddingLeft: 0 }} onClick={() => setOpen(open === l.id ? null : l.id)}>
                    <User size={15} /> View seller details <ChevronDown size={15} style={{ transform: open === l.id ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                  </button>
                  {open === l.id && (
                    <div className="row-between wrap fade-up" style={{ padding: 12, borderRadius: 12, background: "var(--bg)" }}>
                      <div>
                        <div className="strong small">{l.seller}</div>
                        <div className="muted tiny">{l.verified === false ? "Seller not yet verified by Nivaas" : "Verified seller · documents checked"}{l.phone ? ` · ${l.phone}` : ""}</div>
                      </div>
                      <button className="btn btn-outline btn-sm" onClick={() => setContact(l)}>Contact seller</button>
                    </div>
                  )}
                  <div className="row" style={{ marginTop: "auto" }}>
                    <button
                      className={`btn ${chosen ? "btn-outline" : "btn-primary"} btn-sm`}
                      onClick={() => {
                        setBuild({ landId: chosen ? null : l.id, ownPlot: null, landTitle: l.title, landLocality: l.locality, landArea: l.areaSqyd });
                        toast(chosen ? "Removed from your build plan" : "Added to your build plan");
                      }}
                    >
                      {chosen ? <><CheckCircle2 size={15} /> In my build plan</> : "Use for my build"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Gallery photos={gallery?.photos} title={gallery?.title} onClose={() => setGallery(null)} />
      <Modal open={pick} onClose={() => setPick(false)} title="Change location" subtitle="Results re-sort by distance from this locality.">
        <LocalityPicker onPick={() => setPick(false)} />
      </Modal>
      <Modal open={own} onClose={() => setOwn(false)} title="Tell us about your plot" subtitle="We'll use it for your budget and developer matching.">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            setBuild({ ownPlot: plot, landId: null });
            setOwn(false);
            toast("Plot saved. Next: estimate your budget.");
          }}
        >
          <div className="field">
            <label className="label" htmlFor="plot-size">Plot size (sq yd)</label>
            <input id="plot-size" type="number" min="50" className="input" value={plot} onChange={(e) => setPlot(+e.target.value)} />
            <span className="hint">{num(plot * 9)} sq ft · in {locality.name}</span>
          </div>
          <button className="btn btn-primary">Save my plot</button>
        </form>
      </Modal>
      <EnquiryModal open={!!contact} onClose={() => setContact(null)} to={contact && { name: contact.seller, slug: contact.sellerSlug }} item={contact && { type: "land", id: contact.id, title: contact.title, url: `/dashboard/lands#${contact.id}` }} subject={contact && `${contact.title}, ${locName(contact.locality)}`} defaultMessage="Hi, is this plot still available? I'd like to see it this week." />
    </>
  );
}
