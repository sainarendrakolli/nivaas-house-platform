"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { GitCompare, Heart, Trash2 } from "lucide-react";
import PropertyArt from "@/components/art/PropertyArt";
import { Empty, PageHeader } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { describe, resolveItem } from "@/lib/compare";
import { inr, kmLabel } from "@/lib/format";
import { useNear } from "@/lib/hooks";

const GROUPS = [
  ["property", "Projects"],
  ["unit", "Units"],
  ["land", "Plots"],
];

export default function Wishlist() {
  const router = useRouter();
  const { wishlist, toggleWish, catalog } = useStore();
  const { dist } = useNear();
  const [picked, setPicked] = useState([]);

  const items = useMemo(() => wishlist.map((w) => resolveItem(w, catalog)).filter(Boolean), [wishlist, catalog]);
  const pickedType = picked[0]?.split(":")[0];
  const toggle = (key) => setPicked((p) => (p.includes(key) ? p.filter((k) => k !== key) : p.length >= 4 ? p : [...p, key]));

  return (
    <>
      <PageHeader icon={Heart} title="Wishlist" subtitle="Select 2–4 items of the same kind and compare them side by side.">
        <button className="btn btn-primary" disabled={picked.length < 2} onClick={() => router.push(`/dashboard/compare?items=${encodeURIComponent(picked.join(","))}`)} id="compare-btn">
          <GitCompare size={16} /> Compare {picked.length ? `(${picked.length})` : ""}
        </button>
      </PageHeader>

      {items.length === 0 ? (
        <Empty icon={Heart} title="Nothing saved yet" text="Tap the heart on any home, unit or plot to save it here.">
          <div className="row">
            <Link href="/dashboard/homes" className="btn btn-primary">Browse homes</Link>
            <Link href="/dashboard/lands" className="btn btn-outline">Browse lands</Link>
          </div>
        </Empty>
      ) : (
        GROUPS.map(([type, label]) => {
          const group = items.filter((i) => i.type === type);
          if (!group.length) return null;
          return (
            <section key={type} className="stack" style={{ marginBottom: 26 }}>
              <h3>{label} · {group.length}</h3>
              <div className="grid grid-3">
                {group.map((it) => {
                  const on = picked.includes(it.key);
                  const disabled = !on && (picked.length >= 4 || (pickedType && pickedType !== type));
                  return (
                    <article key={it.key} className="card card-hover" style={{ overflow: "hidden", borderColor: on ? "var(--teal)" : undefined, boxShadow: on ? "0 0 0 4px rgba(34,160,135,.12)" : undefined }}>
                      <div style={{ position: "relative" }}>
                        {it.photos?.length ? <img src={it.photos[0].image} alt="" style={{ width: "100%", height: 140, objectFit: "cover", display: "block" }} /> : <PropertyArt kind={it.landKind || it.kind.replace(" unit", "")} seed={it.seed} height={140} />}
                        <label className="chip" style={{ position: "absolute", top: 10, left: 10, opacity: disabled ? 0.5 : 1, cursor: disabled ? "not-allowed" : "pointer" }}>
                          <input type="checkbox" checked={on} disabled={disabled} onChange={() => toggle(it.key)} /> Compare
                        </label>
                      </div>
                      <div className="stack" style={{ padding: 14, gap: 6 }}>
                        <Link href={it.href} className="strong">{it.title}</Link>
                        <span className="muted small">{describe(it)} · {kmLabel(dist(it.locality))}</span>
                        <div className="row-between">
                          <span className="price">{it.priceLabel.map((x) => inr(x)).join(" – ")}</span>
                          <button className="icon-btn" onClick={() => { toggleWish(it.type, it.id); setPicked((p) => p.filter((k) => k !== it.key)); }} aria-label="Remove from wishlist">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </>
  );
}
