"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarCheck, MapPin, Paintbrush, Phone, Truck } from "lucide-react";
import { BookingModal } from "@/components/dash/Modals";
import ProductCard from "@/components/dash/ProductCard";
import { Empty, PageHeader, Stars } from "@/components/ui";
import { Gallery } from "@/components/ui/Photos";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { kmLabel } from "@/lib/format";
import { locName } from "@/lib/hooks";
import { colourHex, useListings } from "@/lib/listings";
import { useProviders } from "@/lib/providers";
import p from "./paints.module.css";

function Paints() {
  const params = useSearchParams();
  const { addToCart } = useStore();
  const { items: shops } = useProviders({ group: "shop", category: "paint-shop" });
  const { items: paints, loading, error } = useListings("products", { group: "paint" });
  const [gallery, setGallery] = useState(null);
  const toast = useToast();
  const [shopId, setShopId] = useState(params.get("shop") || "all");
  const [brand, setBrand] = useState("All");
  const [visit, setVisit] = useState(null);

  const brands = ["All", ...new Set(paints.map((x) => x.brand).filter(Boolean))];
  const items = useMemo(() => paints.filter((x) => (shopId === "all" || x.provider?.slug === shopId) && (brand === "All" || x.brand === brand)), [paints, shopId, brand]);

  const add = (item, v, colour) => {
    addToCart({ product: item.id, variant: v.label, colour: typeof colour === "string" ? colour : "", shop: item.provider?.slug, key: `${item.id}-${colour}-${v.label}`, kind: "paint", name: `${item.name} · ${v.label}`, meta: [item.brand, colour, item.provider?.name].filter(Boolean).join(" · "), price: v.price, color: colourHex(colour || "white") });
    toast(`${item.name} (${v.label}${colour ? `, ${colour}` : ""}) added to cart`);
  };

  return (
    <>
      <PageHeader icon={Paintbrush} title="Paints" subtitle="Order paints from shops near you, or book a painter to visit your site." />
      <div className={p.layout}>
        <aside className="stack" style={{ gap: 10 }}>
          <button className={`${p.shop} ${shopId === "all" ? p.shopOn : ""}`} onClick={() => setShopId("all")}>
            <strong className="small">All nearby shops</strong>
            <span className="muted tiny">{paints.length} products</span>
          </button>
          {shops.map((sh) => (
            <div key={sh.id} className={`${p.shop} ${shopId === sh.id ? p.shopOn : ""}`} onClick={() => setShopId(sh.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setShopId(sh.id)}>
              <div className="row-between">
                <strong className="small">{sh.name}</strong>
                <Stars value={sh.rating} />
              </div>
              <span className="muted tiny">{sh.dealer}</span>
              <span className="row muted tiny" style={{ gap: 4 }}><MapPin size={12} /> {locName(sh.locality)} · {kmLabel(sh.distance)}</span>
              {sh.delivery && <span className="row tiny" style={{ gap: 4, color: "var(--teal-600)" }}><Truck size={12} /> {sh.delivery} delivery</span>}
              <div className="row" style={{ marginTop: 6 }}>
                {sh.phone && (
                  <a href={`tel:${sh.phone.replace(/\s/g, "")}`} className="btn btn-outline btn-sm" onClick={(e) => e.stopPropagation()}>
                    <Phone size={13} /> Call
                  </a>
                )}
                <button
                  className="btn btn-outline btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setVisit(sh);
                  }}
                >
                  <CalendarCheck size={13} /> Book visit
                </button>
              </div>
            </div>
          ))}
        </aside>
        <div>
          <div className="row wrap" style={{ gap: 8, marginBottom: 16 }}>
            {brands.map((b) => (
              <button key={b} className={`chip ${brand === b ? "active" : ""}`} onClick={() => setBrand(b)}>{b}</button>
            ))}
          </div>
          {loading ? (
            <p className="muted small">Loading paints…</p>
          ) : error ? (
            <Empty icon={Paintbrush} title="Couldn't load paints" text={error} />
          ) : items.length === 0 ? (
            <Empty icon={Paintbrush} title="No paints here yet" text="Shops add their products from their Nivaas shop page." />
          ) : (
            <div className="grid grid-4">
              {items.map((it) => (
                <ProductCard key={it.id} item={it} onAdd={add} onPhotos={() => setGallery(it)} />
              ))}
            </div>
          )}
        </div>
      </div>
      <Gallery photos={gallery?.photos} title={gallery?.name} onClose={() => setGallery(null)} />
      <BookingModal open={!!visit} onClose={() => setVisit(null)} provider={visit} kind="Painter visit" note="colour consultation & measurement" />
    </>
  );
}

export default function PaintsPage() {
  return (
    <Suspense>
      <Paints />
    </Suspense>
  );
}
