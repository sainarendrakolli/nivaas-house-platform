"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, GitCompare, MapPin, Plus, Trophy, X } from "lucide-react";
import { kmBetween, MapView } from "@/components/map";
import { useToast } from "@/components/ui/Toast";
import { meApi } from "@/lib/api";
import PropertyArt from "@/components/art/PropertyArt";
import { Empty, PageHeader } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { resolveItem } from "@/lib/compare";
import { inr, num } from "@/lib/format";
import { locName, useNear } from "@/lib/hooks";

function Compare() {
  const params = useSearchParams();
  const { catalog, wishlist } = useStore();
  const { locality, dist } = useNear();
  const [places, setPlaces] = useState([]);
  useEffect(() => {
    meApi.places().then(setPlaces).catch(() => {});
  }, []);

  const items = useMemo(() => {
    const keys = (params.get("items") || "").split(",").filter(Boolean);
    const source = keys.length ? keys.map((k) => ({ type: k.split(":")[0], id: k.split(":").slice(1).join(":") })) : wishlist.filter((w) => w.type === wishlist[0]?.type).slice(0, 4);
    return source.map((w) => resolveItem(w, catalog)).filter(Boolean);
  }, [params, catalog, wishlist]);

  if (items.length < 2)
    return (
      <>
        <PageHeader icon={GitCompare} title="Compare" />
        <Empty icon={GitCompare} title="Pick at least two items" text="Save homes, units or plots, then select them in your wishlist.">
          <Link href="/dashboard/wishlist" className="btn btn-primary">Go to wishlist</Link>
        </Empty>
      </>
    );

  const amenities = [...new Set(items.flatMap((i) => i.amenities))];
  const rows = [
    { label: "Price", get: (i) => i.price, fmt: (v) => inr(v), best: "min" },
    { label: "Price per sq ft", get: (i) => i.price / i.area, fmt: (v) => inr(v, { compact: false }), best: "min" },
    { label: "Area", get: (i) => i.area, fmt: (v) => `${num(v)} sq ft`, best: "max" },
    { label: `Distance from ${locality.name}`, get: (i) => dist(i.locality), fmt: (v) => (v == null ? "—" : `${v.toFixed(1)} km`), best: "min" },
    ...places.map((pl) => ({ label: `To ${pl.name}`, get: (i) => kmBetween(i.pin, pl.point), fmt: (v) => (v == null ? "—" : `${v.toFixed(1)} km`), best: "min" })),
    { label: "Configuration", get: (i) => i.bhk, fmt: (v) => (v === "—" ? "—" : `${v} BHK`) },
    { label: "Facing / road", get: (i) => i.facing },
    { label: "Floor / size", get: (i) => i.floor },
    { label: "Possession", get: (i) => i.possession },
    { label: "Developer rating", get: (i) => i.developer?.rating ?? null, fmt: (v) => (v ? `★ ${v.toFixed(1)}` : "—"), best: "max" },
  ];

  const bestIdx = (r) => {
    if (!r.best) return -1;
    const vals = items.map(r.get);
    const valid = vals.filter((v) => v != null);
    if (valid.length < 2) return -1;
    const target = r.best === "min" ? Math.min(...valid) : Math.max(...valid);
    return vals.indexOf(target);
  };

  return (
    <>
      <PageHeader icon={GitCompare} title="Compare" subtitle="Best value in each row is highlighted. Add places you care about to compare distances." />
      <Places places={places} setPlaces={setPlaces} />
      <div className="table-wrap fade-up">
        <table className="table" style={{ minWidth: 220 + items.length * 220 }}>
          <thead>
            <tr>
              <th style={{ width: 200 }} />
              {items.map((it) => (
                <th key={it.key} style={{ textTransform: "none", letterSpacing: 0, background: "var(--card)" }}>
                  <div style={{ borderRadius: 10, overflow: "hidden", marginBottom: 10 }}>
                    {it.photos?.length ? <img src={it.photos[0].image} alt="" style={{ width: "100%", height: 100, objectFit: "cover", display: "block" }} /> : <PropertyArt kind={it.landKind || it.kind.replace(" unit", "")} seed={it.seed} height={100} />}
                  </div>
                  <Link href={it.href} style={{ fontFamily: "var(--font-display)", fontSize: 15, color: "var(--fg)" }}>{it.title}</Link>
                  <div className="muted tiny" style={{ fontWeight: 400 }}>{it.kind} · {locName(it.locality)}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const b = bestIdx(r);
              return (
                <tr key={r.label}>
                  <td className="strong small">{r.label}</td>
                  {items.map((it, i) => {
                    const v = r.get(it);
                    return (
                      <td key={it.key} style={i === b ? { background: "var(--teal-50)", fontWeight: 600, color: "var(--teal-600)" } : undefined}>
                        <span className="row" style={{ gap: 6 }}>
                          {r.fmt ? r.fmt(v) : v ?? "—"} {i === b && <Trophy size={14} />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {amenities.map((a) => (
              <tr key={a}>
                <td className="small muted">{a}</td>
                {items.map((it) => (
                  <td key={it.key}>{it.amenities.includes(a) ? <Check size={16} style={{ color: "var(--teal)" }} /> : <X size={16} style={{ color: "#c9ccd1" }} />}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Places({ places, setPlaces }) {
  const toast = useToast();
  const [adding, setAdding] = useState(null);
  const pick = useCallback((lat, lng) => setAdding((a) => ({ ...a, lat, lng })), []);
  const save = async (e) => {
    e.preventDefault();
    try {
      const p = await meApi.addPlace({ name: adding.name, lat: adding.lat, lng: adding.lng });
      setPlaces((l) => [...l, p]);
      setAdding(null);
      toast(`${p.name} added. Distances to it now show below.`);
    } catch (err) {
      toast(err.message);
    }
  };
  const remove = async (p) => {
    await meApi.removePlace(p.id).catch(() => {});
    setPlaces((l) => l.filter((x) => x.id !== p.id));
  };
  return (
    <div className="card card-pad stack" style={{ marginBottom: 16, gap: 10 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        <strong className="small row" style={{ gap: 6 }}><MapPin size={15} /> Places I care about</strong>
        {places.map((p) => (
          <span key={p.id} className="tag row" style={{ gap: 4 }}>
            {p.name}
            <button onClick={() => remove(p)} aria-label={`Remove ${p.name}`} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", display: "grid" }}><X size={12} /></button>
          </span>
        ))}
        {!adding && places.length < 10 && <button className="btn btn-outline btn-sm" onClick={() => setAdding({ name: "", lat: null, lng: null })} id="add-place"><Plus size={14} /> Add a place</button>}
      </div>
      {adding && (
        <form className="stack" onSubmit={save} style={{ gap: 8 }}>
          <div className="row wrap" style={{ gap: 8 }}>
            <input className="input" style={{ maxWidth: 260 }} required maxLength={60} placeholder="Office, School, Parents' home…" value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} aria-label="Place name" id="place-name" />
            <button className="btn btn-primary btn-sm" disabled={!adding.lat || !adding.name} id="place-save">Save place</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(null)}>Cancel</button>
            <span className="muted tiny">{adding.lat ? `Pinned at ${adding.lat}, ${adding.lng}` : "Click the map to pin it."}</span>
          </div>
          <MapView height={300} onPick={pick} picked={adding.lat ? { lat: adding.lat, lng: adding.lng } : null} />
        </form>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense>
      <Compare />
    </Suspense>
  );
}
