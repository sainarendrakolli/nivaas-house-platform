"use client";

import Link from "next/link";
import { useState } from "react";
import { BadgeCheck, CalendarCheck, Lamp, MapPin, Palette, Sofa, Sprout } from "lucide-react";
import { BookingModal } from "@/components/dash/Modals";
import ProductCard from "@/components/dash/ProductCard";
import { Logo } from "@/components/dash/ProviderBits";
import { Empty, PageHeader, Stars } from "@/components/ui";
import { Cover, Gallery } from "@/components/ui/Photos";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { useListings } from "@/lib/listings";
import { inr, kmLabel } from "@/lib/format";
import { locName } from "@/lib/hooks";
import { useProviders } from "@/lib/providers";

const KIND_FOR_TAB = { Furniture: "furniture", Lighting: "lighting", Decor: "decor" };

function ShopItems({ tab }) {
  const { addToCart } = useStore();
  const toast = useToast();
  const [gallery, setGallery] = useState(null);
  const { items, loading, error } = useListings("products", { group: "interior", kind: KIND_FOR_TAB[tab] });
  const add = (item, v, colour) => {
    addToCart({ product: item.id, variant: v.label, colour: typeof colour === "string" ? colour : "", shop: item.provider?.slug, key: `${item.id}-${v.label}-${colour}`, kind: "interior", name: `${item.name}${v.label && v.label !== "each" ? ` · ${v.label}` : ""}`, meta: [item.brand, colour, item.provider?.name].filter(Boolean).join(" · "), price: v.price });
    toast(`${item.name} added to cart`);
  };
  if (loading) return <div className="grid grid-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 260 }} />)}</div>;
  if (error) return <Empty icon={Sofa} title={`Couldn't load ${tab.toLowerCase()}`} text={error} />;
  if (!items.length) return <Empty icon={Sofa} title={`No ${tab.toLowerCase()} listed yet`} text="Furniture and decor shops add their products from their Nivaas shop page." />;
  return (
    <>
      <div className="grid grid-4">
        {items.map((it) => <ProductCard key={it.id} item={it} onAdd={add} onPhotos={() => setGallery(it)} />)}
      </div>
      <Gallery photos={gallery?.photos} title={gallery?.name} onClose={() => setGallery(null)} />
    </>
  );
}

const TABS = [
  ["Designers", Palette],
  ["Furniture", Sofa],
  ["Lighting", Lamp],
  ["Decor", Sprout],
];

export default function Interiors() {
  const [tab, setTab] = useState("Designers");
  const [book, setBook] = useState(null);
  const { items: studios, loading } = useProviders({ group: "interior" });
  const [gallery, setGallery] = useState(null);

  return (
    <>
      <PageHeader icon={Sofa} title="Interior selection" subtitle="Book a designer consultation, or pick furniture, lighting and decor for your home." />
      <div className="tabs" style={{ marginBottom: 20 }} role="tablist">
        {TABS.map(([t, I]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)} id={`tab-${t.toLowerCase()}`}>
            <I size={16} /> {t}
          </button>
        ))}
      </div>

      {tab === "Designers" ? (
        <div className="grid grid-3">
          {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 260 }} />)}
          {!loading && studios.length === 0 && <p className="muted">No interior studios near you yet.</p>}
          {studios.map((d, i) => (
            <article key={d.id} className="card card-hover stack fade-up" style={{ animationDelay: `${i * 50}ms`, overflow: "hidden", gap: 0 }}>
              <Cover photos={d.photos} height={150} alt={d.name} onOpen={() => setGallery(d)} fallback={<div style={{ height: 150, display: "grid", placeItems: "center", background: "linear-gradient(140deg,#ede9fe,#f5f3ff)", color: "#6e56cf" }}><Palette size={48} strokeWidth={1.3} /></div>} />
              <div className="stack" style={{ padding: 16, gap: 10, flex: 1 }}>
                <div className="row" style={{ gap: 12 }}>
                  <Logo src={d.logo} name={d.name} size={48} />
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ fontSize: 17 }}>{d.name}</h3>
                    <div className="row muted tiny" style={{ gap: 4 }}>
                      {d.years ? `${d.years} yrs · ` : ""}
                      {d.verified ? <><BadgeCheck size={12} style={{ color: "var(--teal)" }} /> Verified studio</> : "New on Nivaas"}
                    </div>
                  </div>
                </div>
                <div className="row-between">
                  {d.style ? <span className="badge badge-violet">{d.style}</span> : <span />}
                  <Stars value={d.rating} />
                </div>
                <div className="muted small row" style={{ gap: 6 }}>
                  <MapPin size={14} /> {locName(d.locality)} · {kmLabel(d.distance)}
                </div>
                {(d.priceFrom || d.fee != null) && (
                  <div className="row wrap small" style={{ gap: 12 }}>
                    {d.priceFrom ? <span>From <strong>{inr(d.priceFrom, { compact: false })}</strong>/sq ft</span> : null}
                    {d.fee != null && <span className="muted">{+d.fee ? `Consultation ${inr(+d.fee, { compact: false })}` : "Free consultation"}</span>}
                  </div>
                )}
                {d.services.length > 0 && (
                  <div className="row wrap" style={{ gap: 6 }}>
                    {d.services.slice(0, 4).map((t) => <span key={t} className="tag">{t}</span>)}
                  </div>
                )}
                <div className="row" style={{ gap: 8, marginTop: "auto" }}>
                  <Link href={`/dashboard/interiors/${d.id}`} className="btn btn-outline btn-sm" id={`studio-${d.id}`}>View portfolio</Link>
                  <button className="btn btn-primary btn-sm" onClick={() => setBook(d)} id={`book-${d.id}`}>
                    <CalendarCheck size={15} /> Book consultation
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <ShopItems tab={tab} />
      )}
      <BookingModal open={!!book} onClose={() => setBook(null)} provider={book} kind="Consultation" note={book?.style} />
      <Gallery photos={gallery?.photos} title={gallery?.name} onClose={() => setGallery(null)} />
    </>
  );
}
