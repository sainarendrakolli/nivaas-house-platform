"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Box,
  Building2,
  Calculator,
  CheckCircle2,
  Factory,
  Hammer,
  HardHat,
  Home as HomeIcon,
  Mail,
  MapPin,
  Paintbrush,
  Ruler,
  ScanEye,
  Send,
  Sofa,
  Store,
  Users,
} from "lucide-react";
import HeroReel from "@/components/landing/HeroReel";
import SiteNav from "@/components/landing/SiteNav";
import LocalityPicker from "@/components/LocalityPicker";
import Logo from "@/components/Logo";
import { Reveal } from "@/components/ui";
import { useLocation } from "@/context/LocationContext";
import s from "@/components/landing/landing.module.css";

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@nivaas.local";

const PATHS = [
  {
    href: "/dashboard",
    id: "path-build",
    icon: Hammer,
    tag: "Build a home",
    title: "From plot to keys, planned properly",
    points: ["Land listings in your locality", "Budget estimate at today's local material prices", "Verified developers with walk-through past work", "Interiors, paints and workers in one place"],
    tone: "teal",
  },
  {
    href: "/dashboard/homes",
    id: "path-buy",
    icon: Building2,
    tag: "Buy a home",
    title: "Walk every room before you visit",
    points: ["Apartments, villas and houses by locality", "Pick a floor, see which units are free", "Room-by-room tours with arrow navigation", "Wishlist and side-by-side compare"],
    tone: "navy",
  },
];

const ROLES = [
  { type: "customer", icon: HomeIcon, title: "General user", cta: "Join to buy or build", text: "Build on your plot or buy a ready home, with every service in one place." },
  { type: "developer", icon: Building2, title: "Developer / builder", cta: "Join as developer", text: "Show your past work with photos, list projects for sale, hire workers." },
  { type: "interior", icon: Sofa, title: "Interior designer", cta: "Join as designer", text: "Show your studio and portfolio and take consultation bookings." },
  { type: "shop", icon: Store, title: "Shop", cta: "Join as shop", text: "Paints, building materials, tiles or hardware: list products, get orders." },
  { type: "land_seller", icon: Ruler, title: "Land seller", cta: "Join as land seller", text: "List plots with photos and reach people planning to build." },
  { type: "worker", icon: HardHat, title: "Worker", cta: "Join as worker", text: "Masons, carpenters, electricians and more: set your rate, get hired nearby." },
  { type: "organization", icon: Factory, title: "Organization", cta: "Join as organization", text: "Post large projects like bridges or campuses and shortlist developers." },
];

const STEPS = [
  { icon: MapPin, title: "Pick your locality", text: "Everything is filtered to where you want to live." },
  { icon: Ruler, title: "Choose land", text: "Browse plots, or tell us about the plot you own." },
  { icon: Calculator, title: "Get a real budget", text: "Quantities × today's local prices, with a phase-wise cash plan." },
  { icon: Users, title: "Select a developer", text: "Compare profiles and walk through homes they've built." },
  { icon: Sofa, title: "Plan interiors", text: "Book designer consultations and pick furniture." },
  { icon: Paintbrush, title: "Finish & move in", text: "Order paints, hire workers, and track to handover." },
];

const FEATURES = [
  { icon: Calculator, title: "Budget estimates that hold", text: "Brick, sand, cement and steel at today's rates in your locality, so work doesn't stall halfway." },
  { icon: ScanEye, title: "Room-by-room tours", text: "Move through every room with arrows, like a street view of the home." },
  { icon: BadgeCheck, title: "Verified partners", text: "Developers, workers and shops are checked before they appear." },
  { icon: Box, title: "Floor-wise availability", text: "See exactly which units are free on each floor before you call." },
  { icon: MapPin, title: "Truly local", text: "Every list is sorted by distance from the locality you choose." },
  { icon: CheckCircle2, title: "Compare with confidence", text: "Price per sq ft, facing, possession and amenities side by side." },
];

export default function Landing() {
  const { locality, chosen } = useLocation();
  const [feedback, setFeedback] = useState("");

  return (
    <>
      <SiteNav />

      <section className={s.hero}>
        <div className={`container ${s.heroGrid}`}>
          <div className={`${s.heroText} fade-up`}>
            <span className={s.kicker}>
              <span className="dot" /> Now live in Hyderabad
            </span>
            <h1 className={s.h1}>
              Build or buy your <span className="grad-text">dream home</span>, without surprises.
            </h1>
            <p className={s.sub}>
              Land, budgets, developers, interiors, paints and ready homes, all in one place and all filtered to the
              locality you choose.
            </p>
            <LocalityPicker />
            <div className="row wrap" style={{ marginTop: 4 }}>
              <Link href="/dashboard" className="btn btn-primary btn-lg" id="hero-build">
                <Hammer size={18} /> Build a home
              </Link>
              <Link href="/dashboard/homes" className="btn btn-outline btn-lg" id="hero-buy">
                <Building2 size={18} /> Buy a home
              </Link>
            </div>
            <p className="muted small">{chosen ? `Showing results around ${locality.name}.` : "Pick a locality to see what's near you."}</p>
          </div>
          <div className={`${s.heroArt} fade-up`} style={{ animationDelay: "120ms" }}>
            <HeroReel />
          </div>
        </div>
      </section>

      <section className={s.strip}>
        <div className={`container ${s.stripGrid}`}>
          {[
            ["18", "Hyderabad localities"],
            ["7", "build steps in one place"],
            ["5", "partner types, from workers to developers"],
            ["Daily", "local material prices"],
          ].map(([v, l], i) => (
            <Reveal key={l} delay={i * 80} className={s.stripItem}>
              <strong>{v}</strong>
              <span>{l}</span>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="paths" className={s.section}>
        <div className="container">
          <Reveal className={s.sectionHead}>
            <h2>What are you planning?</h2>
            <p>Two journeys, one platform. Switch any time from your dashboard.</p>
          </Reveal>
          <div className="grid grid-2">
            {PATHS.map((p, i) => (
              <Reveal key={p.id} delay={i * 100}>
                <Link href={p.href} id={p.id} className={`card card-hover ${s.path} ${s[p.tone]}`}>
                  <span className={s.pathIcon}>
                    <p.icon size={24} />
                  </span>
                  <span className={s.pathTag}>{p.tag}</span>
                  <h3>{p.title}</h3>
                  <ul>
                    {p.points.map((t) => (
                      <li key={t}>
                        <CheckCircle2 size={16} /> {t}
                      </li>
                    ))}
                  </ul>
                  <span className={s.pathCta}>
                    {chosen ? `Start in ${locality.name}` : "Get started"} <ArrowRight size={16} />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="roles" className={`${s.section} ${s.alt}`}>
        <div className="container">
          <Reveal className={s.sectionHead}>
            <h2>Choose your role</h2>
            <p>Everyone who builds a home works here: pick how you'll use Nivaas.</p>
          </Reveal>
          <div className={s.roles}>
            {ROLES.map((r, i) => (
              <Reveal key={r.type} delay={i * 70}>
                <Link href={`/register?type=${r.type}`} className={`card card-hover ${s.role}`} id={`role-${r.type}`}>
                  <span className={s.roleIcon}>
                    <r.icon size={26} />
                  </span>
                  <h3>{r.title}</h3>
                  <p>{r.text}</p>
                  <span className={s.roleCta}>
                    {r.cta} <ArrowRight size={14} />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className={s.section}>
        <div className="container">
          <Reveal className={s.sectionHead}>
            <h2>How building with Nivaas works</h2>
            <p>The same order a good site engineer would follow, in your sidebar.</p>
          </Reveal>
          <div className={s.steps}>
            {STEPS.map((st, i) => (
              <Reveal key={st.title} delay={i * 80} className={s.step}>
                <span className={s.stepNum}>{i + 1}</span>
                <st.icon size={22} className={s.stepIcon} />
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className={`${s.section} ${s.alt}`}>
        <div className="container">
          <Reveal className={s.sectionHead}>
            <h2>Why Nivaas?</h2>
            <p>Most home projects stall because of bad estimates and scattered vendors. We fix both.</p>
          </Reveal>
          <div className="grid grid-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 90}>
                <div className={`card card-hover ${s.feature}`}>
                  <span className={s.featureIcon}>
                    <f.icon size={22} />
                  </span>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className={s.section}>
        <Reveal className={`container ${s.cta}`}>
          <div>
            <h2>Your home starts with one email.</h2>
            <p>Register in a minute as a home buyer, builder, designer, shop or land seller.</p>
          </div>
          <Link href="/register" className="btn btn-lg" id="cta-start">
            Get started free <ArrowRight size={18} />
          </Link>
        </Reveal>
      </section>

      <footer className={s.footer}>
        <div className={`container ${s.footGrid}`}>
          <div className="stack">
            <Logo size={34} />
            <p className="muted small">Building the future of home ownership in Hyderabad. Plan, build and buy with confidence.</p>
          </div>
          <div className="stack">
            <h4>Platform</h4>
            <Link href="/dashboard" className="muted small">Build a home</Link>
            <Link href="/dashboard/homes" className="muted small">Buy a home</Link>
            <Link href="/register?type=developer" className="muted small">Register as a partner</Link>
            <Link href="/login" className="muted small">Log in</Link>
          </div>
          <div className="stack">
            <h4>Support</h4>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="row muted small">
              <Mail size={15} /> {SUPPORT_EMAIL}
            </a>
          </div>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              window.location.href = `mailto:${SUPPORT_EMAIL}?subject=Nivaas feedback&body=${encodeURIComponent(feedback)}`;
            }}
          >
            <h4>Send feedback</h4>
            <div className="row">
              <input className="input" placeholder="Your feedback…" value={feedback} onChange={(e) => setFeedback(e.target.value)} aria-label="Feedback" />
              <button className="btn btn-primary" disabled={!feedback.trim()} aria-label="Send feedback">
                <Send size={16} />
              </button>
            </div>
          </form>
        </div>
        <div className={`container ${s.copy}`}>© {new Date().getFullYear()} Nivaas. All rights reserved.</div>
      </footer>
    </>
  );
}
