"use client";

import { Footprints, Images } from "lucide-react";
import PropertyArt from "@/components/art/PropertyArt";
import ItemManager from "@/components/partner/ItemManager";
import { useAuth } from "@/context/AuthContext";
import { num } from "@/lib/format";

const year = new Date().getFullYear();

export default function Portfolio() {
  const { user } = useAuth();
  const interior = user.account_type === "interior";
  const fields = [
    { key: "title", label: "Project name", required: true, full: true, placeholder: interior ? "e.g. 3BHK at My Home Avatar" : "e.g. Duplex villa at Narsingi" },
    { key: "kind", label: "Type", type: "select", options: interior ? ["Full home interior", "Modular kitchen", "Living room", "Bedroom", "Office"] : ["Independent house", "Villa", "Apartment", "Commercial"] },
    { key: "locality", label: "Locality", type: "locality", required: true },
    { key: "pin", label: "Exact location", type: "pin" },
    { key: "year", label: "Completed in", type: "number" },
    { key: "area_sqft", label: "Area (sq ft)", type: "number" },
    { key: "bhk", label: "Bedrooms", type: "number" },
    ...(interior
      ? []
      : [
          { key: "actual_cost", label: "Actual total cost (₹, private)", type: "number", hint: "Never shown to customers. Makes Nivaas's budget estimate more accurate." },
          { key: "quality", label: "Finish quality", type: "select", options: [["", "Not set"], ["basic", "Basic"], ["standard", "Standard"], ["premium", "Premium"]] },
        ]),
    { key: "description", label: "About this project", type: "textarea" },
  ];
  return (
    <ItemManager
      rooms
      kind="portfolio"
      icon={interior ? Images : Footprints}
      title={interior ? "Portfolio" : "My works"}
      subtitle={interior ? "Projects with photos shown on your studio page under Interiors." : "Past projects shown on your developer profile, with photos and a room-by-room walkthrough."}
      addLabel="Add project"
      noun="Project"
      publicNote={`Customers can now see it on your ${interior ? "studio" : "developer"} page.`}
      fields={fields}
      blank={{ title: "", kind: fields[1].options[0], locality: "gachibowli", year, area_sqft: "", bhk: 3, actual_cost: "", quality: "", description: "" }}
      art={(p) => <PropertyArt kind={interior ? "Apartment" : p.kind} seed={p.id} height={170} />}
      card={(p) => ({
        title: p.title,
        lines: [`${p.kind} · ${p.locality?.name}`, [p.year, p.area_sqft ? `${num(p.area_sqft)} sq ft` : "", p.bhk ? `${p.bhk} BHK` : ""].filter(Boolean).join(" · ")],
      })}
    />
  );
}
