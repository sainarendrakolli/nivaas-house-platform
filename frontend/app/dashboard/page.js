"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Calculator, CheckCircle2, Circle, Heart, MapPin, Paintbrush, Phone, Sparkles, Store, Users } from "lucide-react";
import { Stars } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import { inr, kmLabel } from "@/lib/format";
import { locName, useNear } from "@/lib/hooks";
import { useProviders } from "@/lib/providers";
import s from "./dashboard.module.css";

export default function Overview() {
  const router = useRouter();
  const { user } = useAuth();
  const { build, estimates, wishlist, threads, orders, catalog } = useStore();
  const { locality, dist, byDistance } = useNear();
  const [q, setQ] = useState({ sqft: 1200, floors: 2, bedrooms: 3, tier: "standard" });

  const land = catalog.lands.find((l) => l.id === build.landId) || (build.landId && build.landTitle ? { title: build.landTitle, locality: build.landLocality } : null);
  const { items: shops } = useProviders({ group: "shop" });
  const { count: devCount } = useProviders({ group: "developer" });
  const steps = [
    { label: "Land", done: !!(land || build.ownPlot), text: land ? `${land.title}, ${locName(land.locality)}` : build.ownPlot ? `Own plot · ${build.ownPlot} sq yd` : "Choose a plot or add yours", href: "/dashboard/lands" },
    { label: "Budget", done: estimates.length > 0, text: estimates[0] ? `${inr(estimates[0].mid)} for ${estimates[0].area} sq ft` : "Estimate at today's prices", href: "/dashboard/budget" },
    { label: "Developer", done: !!build.developerId, text: build.developerName || "Compare builders near you", href: "/dashboard/developers" },
    { label: "Interiors", done: threads.some((t) => t.kind === "consultation" && t.status !== "cancelled"), text: threads.some((t) => t.kind === "consultation") ? "Consultation requested" : "Book a designer consultation", href: "/dashboard/interiors" },
    { label: "Paints & materials", done: orders.length > 0, text: orders.length ? `${orders.length} order(s) placed` : "Order from local shops", href: "/dashboard/paints" },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  const suppliers = shops.slice(0, 4);

  return (
    <div className={s.overview}>
      <div className="stack" style={{ gap: 22, minWidth: 0 }}>
        <div className="fade-up">
          <h1 style={{ fontSize: 30 }}>Welcome back, {user?.name?.split(" ")[0] || "there"}!</h1>
          <p className="muted" style={{ marginTop: 6 }}>Plan your home in {locality.name}, step by step.</p>
        </div>

        <div className={`card card-pad ${s.progress} fade-up`}>
          <div className="row-between">
            <div>
              <h3>Your build plan</h3>
              <p className="muted small">{doneCount} of {steps.length} steps done</p>
            </div>
            <div className={s.ring} style={{ "--p": doneCount / steps.length }}>
              <span>{Math.round((doneCount / steps.length) * 100)}%</span>
            </div>
          </div>
          <div className={s.steps}>
            {steps.map((st, i) => (
              <Link key={st.label} href={st.href} className={`${s.step} ${st.done ? s.stepDone : ""}`}>
                {st.done ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                <div style={{ minWidth: 0 }}>
                  <div className="strong small">{i + 1}. {st.label}</div>
                  <div className="muted tiny" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{st.text}</div>
                </div>
                <ArrowRight size={16} className={s.stepArrow} />
              </Link>
            ))}
          </div>
        </div>

        <form
          className="card card-pad stack fade-up"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/dashboard/budget?sqft=${q.sqft}&floors=${q.floors}&bedrooms=${q.bedrooms}&tier=${q.tier}&go=1`);
          }}
        >
          <div className="row">
            <Calculator size={20} style={{ color: "var(--teal)" }} />
            <h3>Quick estimate</h3>
          </div>
          <p className="muted small" style={{ marginTop: -8 }}>Enter the basics. We'll price them at today's rates in {locality.name}.</p>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="q-sqft">Built-up per floor (sq ft)</label>
              <input id="q-sqft" type="number" min="300" className="input" value={q.sqft} onChange={(e) => setQ({ ...q, sqft: +e.target.value })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="q-floors">Floors</label>
              <select id="q-floors" className="select" value={q.floors} onChange={(e) => setQ({ ...q, floors: +e.target.value })}>
                {[1, 2, 3, 4, 5].map((f) => (
                  <option key={f} value={f}>{f === 1 ? "Ground only" : `G+${f - 1}`}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="q-bed">Bedrooms</label>
              <input id="q-bed" type="number" min="1" max="10" className="input" value={q.bedrooms} onChange={(e) => setQ({ ...q, bedrooms: +e.target.value })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="q-tier">Finish</label>
              <select id="q-tier" className="select" value={q.tier} onChange={(e) => setQ({ ...q, tier: e.target.value })}>
                <option value="economy">Economy</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
              </select>
            </div>
          </div>
          <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} id="quick-estimate">
            <Sparkles size={16} /> Estimate my budget
          </button>
        </form>

        <div className="grid grid-2">
          <Link href="/dashboard/homes" className="card card-pad card-hover row" style={{ gap: 14 }}>
            <span className={s.tile}><Heart size={20} /></span>
            <div>
              <div className="strong">{wishlist.length} saved</div>
              <div className="muted small">Homes, units and plots in your wishlist</div>
            </div>
          </Link>
          <Link href="/dashboard/developers" className="card card-pad card-hover row" style={{ gap: 14 }}>
            <span className={s.tile}><Users size={20} /></span>
            <div>
              <div className="strong">{devCount} developers</div>
              <div className="muted small">Verified builders around {locality.name}</div>
            </div>
          </Link>
        </div>
      </div>

      <aside className={s.rail}>
        <h3 className="row" style={{ fontSize: 17 }}>
          <Store size={18} style={{ color: "var(--teal)" }} /> Nearby suppliers
        </h3>
        {suppliers.map((sh) => (
          <div key={sh.id} className="card" style={{ padding: 16 }}>
            <div className="row" style={{ alignItems: "flex-start" }}>
              <span className={s.tile} style={{ width: 38, height: 38 }}>
                <Paintbrush size={17} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row-between">
                  <span className="strong small">{sh.name}</span>
                  <Stars value={sh.rating} />
                </div>
                <div className="muted tiny">{sh.trade} · {sh.dealer}</div>
                <div className="row tiny muted" style={{ marginTop: 6, gap: 6 }}>
                  <MapPin size={12} /> {locName(sh.locality)} · {kmLabel(sh.distance)}
                </div>
              </div>
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <a href={`tel:${(sh.phone || "").replace(/\s/g, "")}`} className="btn btn-primary btn-sm">
                <Phone size={14} /> Contact
              </a>
              <Link href={sh.category === "paint-shop" ? `/dashboard/paints?shop=${sh.id}` : sh.category === "interior-studio" ? "/dashboard/interiors" : "/dashboard/budget"} className="btn btn-outline btn-sm">{sh.category === "paint-shop" ? "View products" : sh.category === "interior-studio" ? "View studio" : "Price my build"}</Link>
            </div>
          </div>
        ))}
      </aside>
    </div>
  );
}
