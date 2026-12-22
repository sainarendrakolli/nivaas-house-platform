"use client";

import { useMemo, useState } from "react";
import { Boxes, MapPin, Phone, Search } from "lucide-react";
import ProductCard from "@/components/dash/ProductCard";
import { Empty, PageHeader } from "@/components/ui";
import { Gallery } from "@/components/ui/Photos";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { kmLabel } from "@/lib/format";
import { locName } from "@/lib/hooks";
import { useListings } from "@/lib/listings";
import { useProviders } from "@/lib/providers";
import s from "../dashboard.module.css";
import p from "../paints/paints.module.css";

const KINDS = [
  ["all", "Everything"],
  ["cement", "Cement"],
  ["steel", "Steel"],
  ["sand", "Sand & aggregate"],
  ["bricks", "Bricks & blocks"],
  ["tiles", "Tiles"],
  ["sanitary", "Sanitary & bath"],
  ["electrical", "Electrical"],
  ["hardware", "Hardware"],
  ["other", "Other"],
];

export default function Materials() {
  const { addToCart } = useStore();
  const toast = useToast();
  const { items, loading, error } = useListings("products", { group: "material" });
  const { items: shops } = useProviders({ group: "shop" });
  const [kind, setKind] = useState("all");
  const [shop, setShop] = useState("all");
  const [q, setQ] = useState("");
  const [gallery, setGallery] = useState(null);

  const sellers = useMemo(() => {
    const ids = new Set(items.map((x) => x.provider?.slug));
    return shops.filter((sh) => ids.has(sh.id));
  }, [items, shops]);
  const list = useMemo(
    () =>
      items.filter(
        (x) =>
          (kind === "all" || x.kind === kind) &&
          (shop === "all" || x.provider?.slug === shop) &&
          `${x.name} ${x.brand} ${x.provider?.name}`.toLowerCase().includes(q.toLowerCase())
      ),
    [items, kind, shop, q]
  );
  const present = new Set(items.map((x) => x.kind));

  const add = (item, v, colour = "") => {
    addToCart({ product: item.id, variant: v.label, colour: typeof colour === "string" ? colour : "", shop: item.provider?.slug, key: `${item.id}-${v.label}`, kind: "material", name: `${item.name} · ${v.label}`, meta: [item.brand, item.provider?.name].filter(Boolean).join(" · "), price: v.price });
    toast(`${item.name} (${v.label}) added to cart`);
  };

  return (
    <>
      <PageHeader icon={Boxes} title="Building materials" subtitle="Cement, steel, bricks, tiles and fittings from shops near you." />
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        {KINDS.filter(([k]) => k === "all" || present.has(k)).map(([k, l]) => (
          <button key={k} className={`chip ${kind === k ? "active" : ""}`} onClick={() => setKind(k)}>{l}</button>
        ))}
      </div>
      <div className={s.filters}>
        <div className={s.search}>
          <Search size={16} />
          <input className="input" placeholder="Search products, brands or shops…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search materials" />
        </div>
      </div>
      <div className={p.layout}>
        <aside className="stack" style={{ gap: 10 }}>
          <button className={`${p.shop} ${shop === "all" ? p.shopOn : ""}`} onClick={() => setShop("all")}>
            <strong className="small">All shops</strong>
            <span className="muted tiny">{items.length} products</span>
          </button>
          {sellers.map((sh) => (
            <button key={sh.id} className={`${p.shop} ${shop === sh.id ? p.shopOn : ""}`} onClick={() => setShop(sh.id)}>
              <strong className="small">{sh.name}</strong>
              <span className="muted tiny">{sh.trade}</span>
              <span className="row muted tiny" style={{ gap: 4 }}><MapPin size={12} /> {locName(sh.locality)} · {kmLabel(sh.distance)}</span>
              {sh.phone && <span className="row tiny" style={{ gap: 4, color: "var(--teal-600)" }}><Phone size={12} /> {sh.phone}</span>}
            </button>
          ))}
        </aside>
        <div>
          {loading ? (
            <p className="muted small">Loading materials…</p>
          ) : error ? (
            <Empty icon={Boxes} title="Couldn't load materials" text={error} />
          ) : list.length === 0 ? (
            <Empty icon={Boxes} title="Nothing here yet" text="Shops add their products from their Nivaas shop page." />
          ) : (
            <div className="grid grid-3">
              {list.map((it) => (
                <ProductCard key={it.id} item={it} onAdd={add} onPhotos={() => setGallery(it)} />
              ))}
            </div>
          )}
        </div>
      </div>
      <Gallery photos={gallery?.photos} title={gallery?.name} onClose={() => setGallery(null)} />
    </>
  );
}
