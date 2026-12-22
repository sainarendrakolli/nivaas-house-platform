"use client";

import { Footprints, Images } from "lucide-react";
import PropertyArt from "@/components/art/PropertyArt";
import { Avatar } from "@/components/ui";
import { num } from "@/lib/format";
import { roomsOf } from "@/lib/data/tours";
import { locName } from "@/lib/hooks";
import { coverFirst } from "@/lib/listings";

/** Partner logo, or initials when they haven't uploaded one. */
export function Logo({ src, name, size = 52 }) {
  if (!src) return <Avatar name={name} size={size} />;
  return <img src={src} alt={`${name} logo`} width={size} height={size} style={{ width: size, height: size, borderRadius: 14, objectFit: "cover", border: "1px solid var(--border)", background: "#fff", flexShrink: 0 }} />;
}

/** Thumbnail strip of a partner's own photos (shop, office, team). */
export function PhotoStrip({ photos = [], onOpen, max = 4, height = 64 }) {
  if (!photos.length) return null;
  const shown = photos.slice(0, max);
  return (
    <div className="row" style={{ gap: 6 }}>
      {shown.map((p, i) => (
        <button key={p.id} type="button" onClick={() => onOpen?.(i)} style={{ position: "relative", flex: 1, height, padding: 0, border: 0, borderRadius: 10, overflow: "hidden", cursor: "zoom-in" }} aria-label={`Photo ${i + 1}`}>
          <img src={p.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          {i === shown.length - 1 && photos.length > max && (
            <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(15,23,42,.55)", color: "#fff", fontWeight: 600, fontSize: 13 }}>+{photos.length - max}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** A portfolio project — API items carry photos; sample items carry a walkthrough tour. */
export function WorkCard({ work, onPhotos, onTour }) {
  const photos = coverFirst(work.photos || []);
  const rooms = roomsOf(photos);
  return (
    <article className="card card-hover" style={{ overflow: "hidden" }}>
      {photos.length ? (
        <button type="button" onClick={() => onPhotos({ ...work, photos })} style={{ position: "relative", display: "block", width: "100%", height: 170, padding: 0, border: 0, cursor: "zoom-in" }} aria-label={`Photos of ${work.title}`}>
          <img src={photos[0].image} alt={work.title} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          {photos.length > 1 && (
            <span className="badge" style={{ position: "absolute", right: 10, bottom: 10, background: "rgba(15,23,42,.7)", color: "#fff" }}><Images size={12} /> {photos.length}</span>
          )}
        </button>
      ) : (
        <PropertyArt kind={work.kind} seed={work.id} height={170} />
      )}
      <div className="stack" style={{ padding: 16, gap: 8 }}>
        <div className="row-between" style={{ gap: 8 }}>
          <h3 style={{ fontSize: 17 }}>{work.title}</h3>
          <span className="badge badge-navy">{work.kind}</span>
        </div>
        <span className="muted small">
          {[locName(work.locality?.slug || work.locality), work.year, (work.area_sqft || work.sqft) && `${num(work.area_sqft || work.sqft)} sq ft`, work.bhk && `${work.bhk} BHK`].filter(Boolean).join(" · ")}
        </span>
        {work.description && <p className="muted small" style={{ margin: 0 }}>{work.description}</p>}
        <div className="row wrap" style={{ gap: 8 }}>
          {rooms.length > 0 && onTour && (
            <button className="btn btn-primary btn-sm" onClick={() => onTour(work)} id={`walk-${work.id}`}><Footprints size={15} /> Walk through {rooms.length} room{rooms.length > 1 ? "s" : ""}</button>
          )}
          {photos.length > 0 && (
            <button className="btn btn-outline btn-sm" onClick={() => onPhotos({ ...work, photos })}><Images size={15} /> {photos.length} photo{photos.length > 1 ? "s" : ""}</button>
          )}
        </div>
      </div>
    </article>
  );
}
