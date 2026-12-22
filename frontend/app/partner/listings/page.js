"use client";

import { useState } from "react";
import { Building2, Grid3x3 } from "lucide-react";
import UnitsManager from "@/components/partner/UnitsManager";
import PropertyArt from "@/components/art/PropertyArt";
import ItemManager from "@/components/partner/ItemManager";
import { inr, num } from "@/lib/format";

const FIELDS = [
  { key: "title", label: "Project name", required: true, full: true, placeholder: "e.g. Ravi Residency" },
  { key: "kind", label: "Type", type: "select", options: ["Apartment", "Villa", "Independent house"] },
  { key: "locality", label: "Locality", type: "locality", required: true },
  { key: "pin", label: "Exact location", type: "pin" },
  { key: "towers", label: "Towers / blocks", type: "number", hint: "Villas and houses: 1" },
  { key: "floors", label: "Floors", type: "number", required: true },
  { key: "units_per_floor", label: "Units per floor", type: "number", required: true },
  { key: "bhk", label: "BHK", type: "number", required: true },
  { key: "built_up_sqft", label: "Built-up per unit (sq ft)", type: "number", required: true },
  { key: "price_per_sqft", label: "Price per sq ft (₹)", type: "number", required: true },
  { key: "possession", label: "Possession", placeholder: "Ready to move / Dec 2027" },
  { key: "rera_no", label: "RERA no." },
  { key: "amenities", label: "Amenities", type: "list", full: true, placeholder: "Clubhouse, Gym, Power backup" },
  { key: "description", label: "Description", type: "textarea" },
];

export default function Listings() {
  const [units, setUnits] = useState(null);
  return (
    <>
    <ItemManager
      extraActions={(l, reload) => (
        <button className="btn btn-outline btn-sm" onClick={() => setUnits({ listing: l, reload })} id={`units-${l.id}`}><Grid3x3 size={14} /> Units</button>
      )}
      rooms
      kind="listings"
      icon={Building2}
      title="Homes for sale"
      subtitle="Projects appear under Buy a home with a floor picker. Every unit is created from towers × floors × units per floor; open Units to set each one's price and status."
      addLabel="Add listing"
      noun="Listing"
      publicNote="It's now visible to buyers under Browse homes."
      fields={FIELDS}
      blank={{ title: "", kind: "Apartment", locality: "kondapur", towers: 1, floors: 10, units_per_floor: 4, bhk: 3, built_up_sqft: 1600, price_per_sqft: 7500, possession: "Ready to move", rera_no: "", amenities: "Clubhouse, Gym, Power backup, 24×7 security", description: "" }}
      statuses={["active", "hidden", "sold"]}
      art={(l) => <PropertyArt kind={l.kind} seed={l.id} height={170} floors={l.floors} />}
      card={(l) => ({
        title: l.title,
        lines: [
          `${l.kind} · ${l.locality?.name}`,
          `${l.towers > 1 ? `${l.towers} towers · ` : ""}${l.floors} floors × ${l.units_per_floor} units · ${l.bhk} BHK · ${num(l.built_up_sqft)} sq ft`,
          l.units?.length ? `${l.units.filter((u) => u.status === "available").length} of ${l.units.length} units available` : "",
        ],
        price: `${inr(l.built_up_sqft * l.price_per_sqft)} onwards`,
      })}
    />
    {units && <UnitsManager listing={units.listing} onClose={() => { setUnits(null); units.reload(); }} />}
    </>
  );
}
