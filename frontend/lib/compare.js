import { propertySummary } from "./data/catalog";
import { locName } from "./hooks";

// Resolve a wishlist entry into a flat record the wishlist and compare pages can render.
export function resolveItem({ type, id }, catalog) {
  if (type === "property") {
    const p = catalog.properties.find((x) => x.id === id);
    if (!p) return null;
    const s = propertySummary(p);
    return {
      key: `property:${id}`, type, id, title: p.title, kind: p.kind, locality: p.locality, href: `/dashboard/homes/${id}`, seed: p.id,
      price: s.priceMin, priceLabel: [s.priceMin, s.priceMax], area: s.sqftMin, bhk: s.bhks.join(", "), possession: p.possession,
      amenities: p.amenities, developer: catalog.developers.find((d) => d.id === p.developer), facing: "Various", floor: `${p.towers[0].floors.length} floors`,
      available: s.available, photos: p.photos || [], pin: p.pin,
    };
  }
  if (type === "unit") {
    const r = catalog.properties.flatMap((p) => p.towers.flatMap((t) => t.floors.flatMap((f) => f.units.map((u) => ({ property: p, floor: f, unit: u }))))).find((x) => x.unit.id === id);
    if (!r) return null;
    const { property: p, floor, unit: u } = r;
    return {
      key: `unit:${id}`, type, id, title: `${p.title} · ${u.unitNo}`, kind: `${p.kind} unit`, locality: p.locality, href: `/dashboard/homes/${p.id}`, seed: p.id,
      price: u.price, priceLabel: [u.price], area: u.builtUp, bhk: String(u.bhk), possession: p.possession, amenities: p.amenities,
      developer: catalog.developers.find((d) => d.id === p.developer), facing: u.facing, floor: `Floor ${floor.number}`, available: u.status === "available" ? 1 : 0, photos: p.photos || [], pin: p.pin,
    };
  }
  if (type === "land") {
    const l = catalog.lands.find((x) => x.id === id);
    if (!l) return null;
    return {
      key: `land:${id}`, type, id, title: l.title, kind: `${l.type} plot`, locality: l.locality, href: `/dashboard/lands#${id}`, seed: l.id, landKind: l.type,
      price: l.price, priceLabel: [l.price], area: l.areaSqyd * 9, bhk: "—", possession: "Immediate", amenities: l.tags, developer: null, facing: l.facing, floor: l.road, available: 1, photos: l.photos || [], pin: l.pin,
    };
  }
  return null;
}

export const describe = (it) => `${it.kind} · ${locName(it.locality)}`;
