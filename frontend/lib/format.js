export function inr(n, { compact = true } = {}) {
  if (n == null || Number.isNaN(n)) return "—";
  if (compact && n >= 1e7) return `₹${(n / 1e7).toFixed(n >= 1e8 ? 1 : 2).replace(/\.0+$/, "")} Cr`;
  if (compact && n >= 1e5) return `₹${(n / 1e5).toFixed(n >= 1e6 ? 1 : 2).replace(/\.0+$/, "")} L`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export const num = (n) => Math.round(n).toLocaleString("en-IN");

export function km(a, b) {
  if (!a || !b) return null;
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const kmLabel = (d) => (d == null ? "" : d < 0.3 ? "in your area" : d < 1 ? `${Math.round(d * 1000)} m away` : `${d.toFixed(1)} km away`);

export const daysAgo = (d) => (d === 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`);

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

export function rng(seed) {
  let s = typeof seed === "string" ? [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) : seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
