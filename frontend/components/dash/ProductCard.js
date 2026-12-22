"use client";

import { useState } from "react";
import { BadgeCheck, Package, ShoppingCart } from "lucide-react";
import { inr } from "@/lib/format";
import { colourHex } from "@/lib/listings";
import p from "@/app/dashboard/paints/paints.module.css";

/** One shop product from the API. Paints show a tinted can; everything else shows its photo or an icon. */
export default function ProductCard({ item, onAdd, onPhotos }) {
  const colours = item.colours || [];
  const variants = item.variants?.length ? item.variants : [{ label: item.unit ? `per ${item.unit}` : "each", price: item.price }];
  const [colour, setColour] = useState(colours[0] || "");
  const [vi, setVi] = useState(0);
  const v = variants[vi] || variants[0];
  const paint = item.kind === "paint" || item.kind === "primer";
  const photo = item.photos?.[0]?.image;
  const hex = colourHex(colour || "white");
  return (
    <article className={`card card-hover ${p.card} fade-up`}>
      {photo ? (
        <button type="button" onClick={onPhotos} style={{ height: 150, padding: 0, border: 0, cursor: "zoom-in", background: "var(--muted)" }} aria-label={`Photos of ${item.name}`}>
          <img src={photo} alt={item.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </button>
      ) : paint ? (
        <div className={p.can} style={{ "--c": hex }}>
          <div className={p.tin}>
            <span className={p.label}>{item.brand || "Paint"}</span>
          </div>
        </div>
      ) : (
        <div style={{ height: 150, display: "grid", placeItems: "center", background: "var(--teal-50)", color: "var(--teal-600)" }}>
          <Package size={46} strokeWidth={1.4} />
        </div>
      )}
      <div className="stack" style={{ padding: 14, gap: 8, flex: 1 }}>
        <div>
          <strong className="small">{item.name}</strong>
          <div className="muted tiny">{[item.brand, item.finish].filter(Boolean).join(" · ")}</div>
        </div>
        {colours.length > 0 && (
          <div className="row wrap" style={{ gap: 6 }} role="radiogroup" aria-label="Colour">
            {colours.map((c) => (
              <button key={c} role="radio" aria-checked={colour === c} aria-label={c} title={c} className={`${p.sw} ${colour === c ? p.swOn : ""}`} style={{ background: colourHex(c) }} onClick={() => setColour(c)} />
            ))}
          </div>
        )}
        {variants.length > 1 && (
          <div className="row wrap" style={{ gap: 6 }}>
            {variants.map((x, i) => (
              <button key={x.label} className={`chip ${vi === i ? "active" : ""}`} style={{ height: 26, padding: "0 10px", fontSize: 12 }} onClick={() => setVi(i)}>{x.label}</button>
            ))}
          </div>
        )}
        <div className="row-between" style={{ marginTop: "auto" }}>
          <span className="price">
            {inr(v.price, { compact: false })}
            {variants.length === 1 && item.unit && <span className="muted tiny"> / {item.unit}</span>}
          </span>
          <button className="btn btn-primary btn-sm" disabled={item.in_stock === false} onClick={() => onAdd(item, v, colour)} aria-label={`Add ${item.name} to cart`}>
            <ShoppingCart size={14} /> {item.in_stock === false ? "Out of stock" : "Add"}
          </button>
        </div>
        <span className="row muted tiny" style={{ gap: 4 }}>
          Sold by {item.provider?.name} {item.provider?.verified && <BadgeCheck size={12} style={{ color: "var(--teal)" }} />}
        </span>
      </div>
    </article>
  );
}
