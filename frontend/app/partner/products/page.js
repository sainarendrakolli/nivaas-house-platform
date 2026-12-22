"use client";

import { Package } from "lucide-react";
import ItemManager from "@/components/partner/ItemManager";
import { useMyProvider } from "@/lib/providers";
import { inr } from "@/lib/format";

const KINDS = [
  ["paint", "Paint"],
  ["primer", "Primer / putty"],
  ["cement", "Cement"],
  ["steel", "Steel"],
  ["sand", "Sand & aggregate"],
  ["bricks", "Bricks & blocks"],
  ["tiles", "Tiles"],
  ["sanitary", "Sanitary & bath"],
  ["electrical", "Electrical"],
  ["hardware", "Hardware"],
  ["furniture", "Furniture"],
  ["lighting", "Lighting"],
  ["decor", "Decor & furnishing"],
  ["other", "Other"],
];
const DEFAULT_KIND = { "paint-shop": "paint", "material-supplier": "cement", "tiles-sanitary": "tiles", "hardware-electrical": "electrical", "furniture-decor": "furniture" };

const FIELDS = [
  { key: "name", label: "Product name", required: true, placeholder: "e.g. Royale Luxury Emulsion" },
  { key: "brand", label: "Brand", placeholder: "e.g. Asian Paints" },
  { key: "kind", label: "Category", type: "select", options: KINDS },
  { key: "unit", label: "Sold per", placeholder: "litre, bag, kg, sq ft, piece" },
  { key: "finish", label: "Finish / spec", placeholder: "e.g. Interior · Matt" },
  { key: "colours", label: "Colours (paints)", type: "list", placeholder: "white, ivory, sage, #c7714f" },
  { key: "variants", label: "Pack sizes and prices", type: "variants", hint: "Add each pack you sell. The lowest price shows on the card." },
  { key: "in_stock", label: "In stock", type: "checkbox" },
  { key: "description", label: "Description", type: "textarea" },
];

const KIND_LABEL = Object.fromEntries(KINDS);

export default function Products() {
  const { provider } = useMyProvider();
  const kind = DEFAULT_KIND[provider?.category] || "other";
  const where = kind === "paint" ? "Paints" : ["furniture", "lighting", "decor"].includes(kind) ? "Interiors (Furniture, Lighting, Decor)" : "Materials";
  return (
    <ItemManager
      kind="products"
      icon={Package}
      title="Products"
      subtitle={`Products you add appear for customers on the ${where} page, with your shop name.`}
      addLabel="Add product"
      noun="Product"
      publicNote={`It's now visible to customers on the ${where} page.`}
      fields={FIELDS}
      blank={{ name: "", brand: "", kind, unit: kind === "paint" ? "litre" : "piece", finish: "", colours: "", variants: [{ label: "", price: "" }], in_stock: true, description: "" }}
      art={(p) => (
        <div style={{ height: "100%", display: "grid", placeItems: "center", background: "linear-gradient(140deg, var(--teal-50), #eef3f8)", color: "var(--teal-600)" }}>
          <Package size={48} strokeWidth={1.3} />
        </div>
      )}
      card={(p) => ({
        title: p.name,
        lines: [[p.brand, KIND_LABEL[p.kind]].filter(Boolean).join(" · "), p.variants?.length ? p.variants.map((v) => v.label).join(" · ") : `per ${p.unit}`, p.in_stock ? "" : "Out of stock"],
        price: `${p.variants?.length > 1 ? "From " : ""}${inr(p.price, { compact: false })}`,
      })}
    />
  );
}
