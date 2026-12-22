"use client";

import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { ArrowLeft, BadgeCheck, Building2, CalendarCheck, Check, Compass, Footprints, Heart, Layers, MapPin, MessageSquare, Ruler } from "lucide-react";
import PropertyArt from "@/components/art/PropertyArt";
import { BookingModal, EnquiryModal } from "@/components/dash/Modals";
import TourViewer from "@/components/tour/TourViewer";
import { hasRoomPhotos, photoTour } from "@/lib/data/tours";
import { Gallery } from "@/components/ui/Photos";
import { Empty, Stars } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { propertySummary } from "@/lib/data/catalog";
import { inr, kmLabel, num } from "@/lib/format";
import { locName, useNear } from "@/lib/hooks";
import h from "./home.module.css";

const STATUS = { available: "Available", held: "On hold", booked: "Booked", sold: "Sold" };

export default function HomeDetail({ params }) {
  const { id } = use(params);
  const { catalog, inWish, toggleWish } = useStore();
  const { dist } = useNear();
  const p = catalog.properties.find((x) => x.id === id);
  const [towerIdx, setTowerIdx] = useState(0);
  const tower = p?.towers[towerIdx];
  const firstFree = useMemo(() => tower?.floors.find((f) => f.units.some((u) => u.status === "available")) || tower?.floors[0], [tower]);
  const [floorNo, setFloorNo] = useState(null);
  const [unitId, setUnitId] = useState(null);
  const [visit, setVisit] = useState(false);
  const [enquire, setEnquire] = useState(false);
  const [gallery, setGallery] = useState(null);

  useEffect(() => {
    setFloorNo(firstFree?.number ?? null);
  }, [firstFree]);

  if (!p) return <Empty icon={Building2} title="Home not found"><Link href="/dashboard/homes" className="btn btn-primary">Back to homes</Link></Empty>;

  const sum = propertySummary(p);
  const dev = catalog.developers.find((d) => d.id === p.developer);
  const floor = tower.floors.find((f) => f.number === floorNo) || tower.floors[0];
  const unit = floor.units.find((u) => u.id === unitId) || floor.units.find((u) => u.status === "available") || floor.units[0];
  const multiFloor = tower.floors.length > 1;
  const realTour = hasRoomPhotos(p.photos) ? photoTour(p.id, p.photos) : null;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <Link href="/dashboard/homes" className="row muted small" style={{ gap: 6 }}>
        <ArrowLeft size={16} /> Back to homes
      </Link>

      <section className={`card ${h.hero} fade-up`}>
        <div className={h.heroArt}>
          {p.photos?.length ? (
            <button type="button" onClick={() => setGallery(0)} style={{ position: "absolute", inset: 0, padding: 0, border: 0, cursor: "zoom-in" }} aria-label="View photos">
              <img src={p.photos[0].image} alt={p.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </button>
          ) : (
            <PropertyArt kind={p.kind} seed={p.id} height="100%" floors={tower.floors.length} />
          )}
          {multiFloor && (
            <div className={h.floorStrip} aria-label="Floors">
              <span className={h.stripTitle}><Layers size={13} /> Floors</span>
              <div className={h.stripList}>
                {tower.floors.map((f) => {
                  const free = f.units.filter((u) => u.status === "available").length;
                  return (
                    <button
                      key={f.number}
                      className={`${h.floorBtn} ${f.number === floor.number ? h.floorOn : ""} ${free ? "" : h.floorFull}`}
                      onClick={() => {
                        setFloorNo(f.number);
                        setUnitId(null);
                      }}
                      disabled={!free}
                      title={free ? `${free} available` : "No units available"}
                      id={`floor-${f.number}`}
                    >
                      <span>{f.number}</span>
                      {free > 0 && <em>{free}</em>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div className={h.heroBody}>
          <div className="row-between" style={{ alignItems: "flex-start" }}>
            <div>
              <span className="badge badge-navy">{p.kind}</span>
              <h1 style={{ fontSize: 28, marginTop: 8 }}>{p.title}</h1>
              <span className="row muted small" style={{ gap: 5, marginTop: 4 }}>
                <MapPin size={14} /> {locName(p.locality)}, Hyderabad · {kmLabel(dist(p.locality))}
              </span>
            </div>
            <button className={`icon-btn ${inWish("property", p.id) ? "on" : ""}`} onClick={() => toggleWish("property", p.id)} aria-label="Save project">
              <Heart size={16} fill={inWish("property", p.id) ? "currentColor" : "none"} />
            </button>
          </div>
          <div className={h.priceBig}>{inr(sum.priceMin)}{sum.priceMax > sum.priceMin ? ` – ${inr(sum.priceMax)}` : ""}</div>
          <div className="row wrap" style={{ gap: 8 }}>
            <span className="tag">{sum.bhks.join(", ")} BHK</span>
            <span className="tag">{num(sum.sqftMin)}–{num(sum.sqftMax)} sq ft</span>
            <span className="tag">{p.possession}</span>
            {p.rera && <span className="badge"><BadgeCheck size={12} /> RERA {p.rera}</span>}
          </div>
          {dev && (
            <Link href={`/dashboard/developers/${dev.slug || ""}`} className={h.dev}>
              <div>
                <span className="muted tiny">Developer</span>
                <div className="strong small">{dev.name}</div>
              </div>
              {dev.rating ? <Stars value={dev.rating} /> : dev.verified && <span className="badge"><BadgeCheck size={12} /> Verified</span>}
            </Link>
          )}
          {p.description && <p className="muted small" style={{ margin: 0 }}>{p.description}</p>}
          <div className="row wrap" style={{ gap: 6 }}>
            {p.amenities.map((a) => (
              <span key={a} className="row tiny muted" style={{ gap: 4, minWidth: 140 }}><Check size={13} style={{ color: "var(--teal)" }} /> {a}</span>
            ))}
          </div>
        </div>
      </section>

      {p.towers.length > 1 && (
        <div className="tabs">
          {p.towers.map((t, i) => (
            <button key={t.name} className={`tab ${i === towerIdx ? "active" : ""}`} onClick={() => { setTowerIdx(i); setUnitId(null); }}>
              Tower {t.name}
            </button>
          ))}
        </div>
      )}

      <section className={h.units}>
        <div className="stack" style={{ gap: 10 }}>
          <h3>{multiFloor ? `Floor ${floor.number} · Tower ${tower.name}` : "Units"}</h3>
          <div className={h.unitGrid}>
            {floor.units.map((u) => (
              <button key={u.id} className={`${h.unit} ${h[u.status]} ${u.id === unit.id ? h.unitOn : ""}`} onClick={() => setUnitId(u.id)} id={`unit-${u.unitNo}`}>
                <strong>{u.unitNo}</strong>
                <span>{u.bhk} BHK · {num(u.builtUp)} sq ft</span>
                <span>{u.facing} facing</span>
                <em>{STATUS[u.status]}</em>
              </button>
            ))}
          </div>
          <div className="row wrap tiny muted" style={{ gap: 14 }}>
            <span className="row" style={{ gap: 5 }}><i className={h.key} style={{ background: "var(--teal)" }} /> Available</span>
            <span className="row" style={{ gap: 5 }}><i className={h.key} style={{ background: "var(--amber)" }} /> On hold</span>
            <span className="row" style={{ gap: 5 }}><i className={h.key} style={{ background: "#c9ccd1" }} /> Sold</span>
          </div>
        </div>

        <aside className="card card-pad stack" style={{ gap: 12 }}>
          <div className="row-between">
            <div>
              <span className="muted tiny">Unit</span>
              <h3>{unit.unitNo}</h3>
            </div>
            <span className={`badge ${unit.status === "available" ? "" : unit.status === "held" ? "badge-amber" : "badge-rose"}`}>{STATUS[unit.status]}</span>
          </div>
          <div className={h.priceBig} style={{ fontSize: 26 }}>{inr(unit.price)}</div>
          <div className="muted tiny">{inr(unit.price / unit.builtUp, { compact: false })}/sq ft</div>
          <div className={h.specs}>
            <span><Building2 size={15} /> {unit.bhk} BHK</span>
            <span><Ruler size={15} /> {num(unit.builtUp)} sq ft built-up</span>
            <span><Ruler size={15} /> {num(unit.carpet)} sq ft carpet</span>
            <span><Compass size={15} /> {unit.facing} facing</span>
            {multiFloor && <span><Layers size={15} /> Floor {floor.number}</span>}
          </div>
          <div className="row wrap">
            <button className={`btn btn-outline btn-sm ${inWish("unit", unit.id) ? "on" : ""}`} onClick={() => toggleWish("unit", unit.id)} id="wish-unit">
              <Heart size={14} fill={inWish("unit", unit.id) ? "var(--rose)" : "none"} color={inWish("unit", unit.id) ? "var(--rose)" : "currentColor"} /> {inWish("unit", unit.id) ? "Saved" : "Save unit"}
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setVisit(true)} disabled={unit.status === "sold" || unit.status === "booked"}>
              <CalendarCheck size={14} /> Book site visit
            </button>
            <button className="btn btn-outline btn-sm" onClick={() => setEnquire(true)}>
              <MessageSquare size={14} /> Enquire
            </button>
          </div>
        </aside>
      </section>

      <section className="stack" style={{ gap: 10 }} id="tour">
        <h2 className="row" style={{ fontSize: 22 }}>
          <Footprints size={22} style={{ color: "var(--teal)" }} /> {realTour ? "Walk through the home" : `Layout of a ${unit.bhk} BHK`}
        </h2>
        <p className="muted small" style={{ marginTop: -6 }}>
          {realTour ? "Room photos from the developer. Drag to look around, tap the arrows to move between rooms." : "Illustration only: the developer hasn't added room photos yet."}
        </p>
        <div className="card" style={{ padding: 12 }}>
          {realTour ? <TourViewer tour={realTour} title={p.title} /> : <TourViewer spec={unit.tour} title={`${p.title} ${unit.unitNo}`} />}
        </div>
      </section>

      <BookingModal open={visit} onClose={() => setVisit(false)} provider={{ slug: p.dev?.slug, name: dev?.name || p.title }} kind="Site visit" note={`${p.title} · ${unit.unitNo}`} item={{ type: "unit", id: unit.id, title: `${p.title} · ${unit.unitNo}`, url: `/dashboard/homes/${p.id}` }} />
      <Gallery photos={gallery === null ? null : p.photos} start={gallery || 0} title={p.title} onClose={() => setGallery(null)} />
      <EnquiryModal open={enquire} onClose={() => setEnquire(false)} to={{ slug: p.dev?.slug, name: dev?.name || p.title }} item={{ type: "unit", id: unit.id, title: `${p.title} · ${unit.unitNo}`, url: `/dashboard/homes/${p.id}` }} subject={`${p.title} · unit ${unit.unitNo}`} defaultMessage={`Hi, I'm interested in unit ${unit.unitNo}. Please share the cost sheet.`} />
    </div>
  );
}
