"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BadgeIndianRupee, Calculator, CalendarClock, Info, Save, Sparkles, Users } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { buildApi } from "@/lib/api";
import { estimate, qualityOf, SOILS, TIERS } from "@/lib/estimator";
import { fmtDate, inr, num } from "@/lib/format";
import { useNear } from "@/lib/hooks";
import b from "./budget.module.css";

const COLORS = ["#1e3a5c", "#22a087", "#c76b4a", "#d9a441", "#6e56cf", "#2b4f78", "#9aa3ad"];

function Budget() {
  const params = useSearchParams();
  const { locality } = useNear();
  const { build, saveEstimate, catalog } = useStore();
  const toast = useToast();
  const plot = build.ownPlot || (catalog.lands.find((l) => l.id === build.landId)?.areaSqyd || build.landArea);
  const [f, setF] = useState({ sqftPerFloor: plot ? Math.round(plot * 9 * 0.6) : 1200, floors: 2, bedrooms: 3, bathrooms: 3, kitchens: 1, tier: "standard", soil: "loamy", interiors: false });
  const [result, setResult] = useState(null);
  const [feed, setFeed] = useState({ prices: {}, calibration: null, date: null });

  useEffect(() => {
    let live = true;
    Promise.all([buildApi.prices(locality.slug).catch(() => ({ prices: {} })), buildApi.calibration({ locality: locality.slug, quality: qualityOf(f.tier) }).catch(() => null)]).then(([p, c]) => {
      if (!live) return;
      const dates = Object.values(p.prices || {}).map((x) => x.date).filter(Boolean).sort();
      setFeed({ prices: p.prices || {}, calibration: c, date: dates[dates.length - 1] || null });
    });
    return () => {
      live = false;
    };
  }, [locality.slug, f.tier]);
  const calc = (x) => estimate({ ...x, prices: feed.prices, calibration: feed.calibration });

  useEffect(() => {
    const n = (k) => (params.get(k) ? +params.get(k) : undefined);
    const next = { ...f };
    if (n("sqft")) next.sqftPerFloor = n("sqft");
    if (n("floors")) next.floors = n("floors");
    if (n("bedrooms")) next.bedrooms = n("bedrooms");
    if (params.get("tier") && TIERS[params.get("tier")]) next.tier = params.get("tier");
    setF(next);
    if (params.get("go")) setResult(calc(next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(() => {
    if (result) setResult(calc(f));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.type === "number" || k === "floors" ? +e.target.value : e.target.value });
  const run = (e) => {
    e?.preventDefault();
    setResult(calc(f));
    setTimeout(() => document.getElementById("estimate-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const conic = useMemo(() => {
    if (!result) return "";
    let acc = 0;
    const total = result.lines.reduce((t, l) => t + l.value, 0);
    return result.lines
      .map((l, i) => {
        const a = acc;
        acc += (l.value / total) * 360;
        return `${COLORS[i % COLORS.length]} ${a}deg ${acc}deg`;
      })
      .join(", ");
  }, [result]);

  return (
    <>
      <PageHeader icon={Calculator} title="Budget estimation" subtitle={`Quantities × today's material prices in ${locality.name}, plus labour, finishing and a 10% buffer.`} />

      <form className="card card-pad stack fade-up" onSubmit={run}>
        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="b-sqft">Built-up per floor (sq ft)</label>
            <input id="b-sqft" type="number" min="200" className="input" value={f.sqftPerFloor} onChange={set("sqftPerFloor")} />
            {plot && <span className="hint">Plot {num(plot)} sq yd ≈ {num(plot * 9)} sq ft</span>}
          </div>
          <div className="field">
            <label className="label" htmlFor="b-floors">Floors</label>
            <select id="b-floors" className="select" value={f.floors} onChange={set("floors")}>
              {[1, 2, 3, 4, 5].map((x) => (
                <option key={x} value={x}>{x === 1 ? "1 (Ground)" : `${x} (G+${x - 1})`}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="b-bed">Bedrooms</label>
            <input id="b-bed" type="number" min="1" className="input" value={f.bedrooms} onChange={set("bedrooms")} />
          </div>
          <div className="field">
            <label className="label" htmlFor="b-bath">Bathrooms</label>
            <input id="b-bath" type="number" min="1" className="input" value={f.bathrooms} onChange={set("bathrooms")} />
          </div>
          <div className="field">
            <label className="label" htmlFor="b-kit">Kitchens</label>
            <input id="b-kit" type="number" min="1" className="input" value={f.kitchens} onChange={set("kitchens")} />
          </div>
          <div className="field">
            <label className="label" htmlFor="b-soil">Soil type</label>
            <select id="b-soil" className="select" value={f.soil} onChange={set("soil")}>
              {Object.entries(SOILS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <p className="label" style={{ marginBottom: 10 }}>Finish level</p>
          <div className={b.tiers}>
            {Object.entries(TIERS).map(([k, t]) => (
              <button type="button" key={k} id={`tier-${k}`} className={`${b.tier} ${f.tier === k ? b.tierOn : ""}`} onClick={() => setF({ ...f, tier: k })}>
                <Sparkles size={18} />
                <strong>{t.label}</strong>
                <span className="muted tiny">{t.desc}</span>
                <span className="price small">~₹{num(t.finishing + t.labour)}/sq ft finish + labour</span>
              </button>
            ))}
          </div>
        </div>

        <label className="row small" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={f.interiors} onChange={set("interiors")} /> Include interiors (modular kitchen, wardrobes, false ceiling)
        </label>

        <button className="btn btn-primary btn-lg" style={{ alignSelf: "flex-start" }} id="calc-estimate">
          <Calculator size={18} /> Calculate estimate
        </button>
      </form>

      {result && (
        <section id="estimate-result" className="stack fade-up" style={{ marginTop: 22 }}>
          <div className={`card ${b.hero}`}>
            <div>
              <p className="muted small">Estimated cost for {num(result.area)} sq ft · {TIERS[f.tier].label}</p>
              <div className={b.total}>{inr(result.mid)}</div>
              <p className="small">
                Likely range <strong>{inr(result.low)} – {inr(result.high)}</strong> · {inr(result.perSqft, { compact: false })}/sq ft
              </p>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <span className="row small"><CalendarClock size={16} /> About {result.months} months to build</span>
              <span className="row small"><BadgeIndianRupee size={16} /> Rates updated {feed.date ? fmtDate(feed.date) : "recently"} · {locality.name}</span>
              {result.calibrated && (
                <span className="row small"><Users size={16} /> Includes real costs of {result.calibrated.n} finished homes {result.calibrated.scope === "locality" ? `in ${locality.name}` : "in Hyderabad"} (median ₹{num(result.calibrated.per_sqft)}/sq ft)</span>
              )}
              <div className="row">
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    saveEstimate({ ...f, locality: locality.slug, mid: Math.round(result.mid), low: Math.round(result.low), high: Math.round(result.high), area: result.area, at: new Date().toISOString() });
                    toast("Estimate saved to your build plan");
                  }}
                  id="save-estimate"
                >
                  <Save size={15} /> Save estimate
                </button>
                <Link href="/dashboard/developers" className="btn btn-outline btn-sm">
                  <Users size={15} /> Find developers
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-2">
            <div className="card card-pad stack">
              <h3>Where the money goes</h3>
              <div className={b.donutRow}>
                <div className={b.donut} style={{ background: `conic-gradient(${conic})` }}>
                  <span>{inr(result.mid)}</span>
                </div>
                <ul className={b.legend}>
                  {result.lines.map((l, i) => (
                    <li key={l.label}>
                      <span style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="small" style={{ flex: 1 }}>{l.label}</span>
                      <strong className="small">{inr(l.value)}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="card card-pad stack">
              <h3>Cash needed by phase</h3>
              <div className={b.phases}>
                {result.phases.map((p) => (
                  <div key={p.label} className={b.phase}>
                    <div className="row-between small">
                      <span>{p.label}</span>
                      <strong>{inr(p.value)}</strong>
                    </div>
                    <div className={b.bar}>
                      <span style={{ width: `${p.share * 100 * 3}%` }} />
                    </div>
                    <span className="muted tiny">From month {p.month}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="stack" style={{ gap: 10 }}>
            <h3>Core materials at today's {locality.name} rates</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th className="num">Quantity</th>
                    <th className="num">Rate</th>
                    <th className="num">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {result.materials.map((m) => (
                    <tr key={m.key}>
                      <td>{m.label}</td>
                      <td className="num">{num(m.qty)} {m.unit === "bag" || m.unit === "piece" ? `${m.unit}s` : m.unit}</td>
                      <td className="num">₹{m.price.toLocaleString("en-IN")}/{m.unit}</td>
                      <td className="num strong">{inr(m.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="row muted tiny" style={{ gap: 6 }}>
              <Info size={13} /> Rates maintained by the Nivaas team for {locality.name} (or city-wide where no local rate exists). This is a planning range; get a detailed quote (BOQ) from your developer.
            </p>
          </div>
        </section>
      )}
    </>
  );
}

export default function BudgetPage() {
  return (
    <Suspense>
      <Budget />
    </Suspense>
  );
}
