"use client";

import { Map } from "lucide-react";
import PropertyArt from "@/components/art/PropertyArt";
import ItemManager from "@/components/partner/ItemManager";
import { inr, num } from "@/lib/format";

const FIELDS = [
  { key: "title", label: "Title", required: true, full: true, placeholder: "e.g. East-facing corner plot near ORR" },
  { key: "land_type", label: "Land type", type: "select", options: ["Residential", "Commercial", "Agricultural"] },
  { key: "locality", label: "Locality", type: "locality", required: true },
  { key: "pin", label: "Exact location", type: "pin" },
  { key: "area_sqyd", label: "Area (sq yd)", type: "number", required: true },
  { key: "price", label: "Total price (₹)", type: "number", required: true, hint: "Full amount, e.g. 6500000 for ₹65 L" },
  { key: "facing", label: "Facing", type: "select", options: ["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West"] },
  { key: "road", label: "Road width", placeholder: "e.g. 40 ft road" },
  { key: "approvals", label: "Approvals", placeholder: "e.g. HMDA approved" },
  { key: "features", label: "Highlights", type: "list", full: true, placeholder: "Corner plot, Gated layout, Clear title" },
  { key: "description", label: "Description", type: "textarea" },
];

const BLANK = { title: "", land_type: "Residential", locality: "gachibowli", area_sqyd: "", price: "", facing: "East", road: "", approvals: "", features: "", description: "" };

export function LandsManager({ title = "My lands", subtitle = "Plots you add here appear under Lands for people planning to build, sorted by distance." }) {
  return (
    <ItemManager
      kind="lands"
      icon={Map}
      title={title}
      subtitle={subtitle}
      addLabel="Add land"
      noun="Land"
      publicNote="It's now visible to customers under Lands."
      fields={FIELDS}
      blank={BLANK}
      statuses={["active", "hidden", "sold"]}
      art={(l) => <PropertyArt kind={l.land_type} seed={l.id} height={170} />}
      card={(l) => ({
        title: l.title,
        lines: [`${l.land_type} · ${l.locality?.name}`, `${num(l.area_sqyd)} sq yd${l.facing ? ` · ${l.facing} facing` : ""}`],
        price: inr(l.price),
      })}
    />
  );
}

