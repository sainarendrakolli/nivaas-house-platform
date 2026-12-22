"use client";

import Link from "next/link";
import { Box, Footprints, Move3d, PencilRuler, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui";

const PLANNED = [
  { icon: PencilRuler, title: "Draw your floor plan", text: "Start from your plot size and drag rooms into place." },
  { icon: Sparkles, title: "Layouts suggested for you", text: "Plans that fit your plot, budget and Vastu preferences." },
  { icon: Move3d, title: "Furnish each room", text: "Drag beds, sofas and wardrobes in, with live cost." },
  { icon: Footprints, title: "Walk through it", text: "Navigate room to room with the same tour viewer used for listings." },
];

export default function DesignPage() {
  return (
    <>
      <PageHeader icon={PencilRuler} title="House design" subtitle="Design your own house and walk into each room." />
      <section className="card card-pad stack" style={{ alignItems: "center", textAlign: "center", padding: "48px 24px", gap: 14 }}>
        <span className="badge badge-violet">Coming soon</span>
        <Box size={52} strokeWidth={1.3} style={{ color: "var(--teal)" }} />
        <h2 style={{ fontSize: 24 }}>Your home, designed by you</h2>
        <p className="muted" style={{ maxWidth: 520 }}>
          We're building a designer that turns your plot into a walkable home. Until then, estimate your budget and explore developers' past homes room by room.
        </p>
        <div className="row wrap" style={{ justifyContent: "center" }}>
          <Link href="/dashboard/budget" className="btn btn-primary">Estimate budget</Link>
          <Link href="/dashboard/developers" className="btn btn-outline">Explore past homes</Link>
        </div>
      </section>
      <div className="grid grid-4" style={{ marginTop: 18 }}>
        {PLANNED.map((p) => (
          <div key={p.title} className="card card-pad stack" style={{ gap: 8 }}>
            <p.icon size={22} style={{ color: "var(--navy)" }} />
            <strong>{p.title}</strong>
            <p className="muted small">{p.text}</p>
          </div>
        ))}
      </div>
    </>
  );
}
