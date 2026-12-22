// Stage-1 quantity model from the design doc: quantities per sq ft × today's local price + labour + finishing + contingency.
// Coefficients are typical thumb-rules for RCC framed residential buildings in India; tune them in admin later.

// Prices come from the admin-managed feed (/estimator/prices/?locality=): latest locality rate, else city-wide.
// FALLBACK is used only if the API can't be reached.
export const FALLBACK_PRICES = {
  cement: { label: "Cement (OPC 53)", unit: "bag", price: 380 },
  steel: { label: "TMT steel Fe550", unit: "kg", price: 64 },
  sand: { label: "Sand (M-sand)", unit: "cft", price: 52 },
  aggregate: { label: "Aggregate 20 mm", unit: "cft", price: 44 },
  bricks: { label: "Red bricks", unit: "piece", price: 9 },
};

const QTY_PER_SQFT = { cement: 0.4, steel: 3.8, sand: 1.8, aggregate: 1.35, bricks: 8 };
const QUALITY = { economy: "basic", standard: "standard", premium: "premium" };
export const qualityOf = (tier) => QUALITY[tier] || "standard";

export const TIERS = {
  economy: { label: "Economy", desc: "Basic finishes, standard fittings", finishing: 450, labour: 330 },
  standard: { label: "Standard", desc: "Vitrified tiles, branded fittings", finishing: 800, labour: 380 },
  premium: { label: "Premium", desc: "Marble/wood, imported fittings", finishing: 1500, labour: 450 },
};

export const SOILS = {
  loamy: { label: "Loamy / hard soil", factor: 1 },
  sandy: { label: "Sandy", factor: 1.04 },
  clay: { label: "Black cotton / clay", factor: 1.1 },
  rocky: { label: "Rocky", factor: 1.06 },
};

const PHASES = [
  ["Foundation & plinth", 0.15],
  ["RCC structure", 0.3],
  ["Brickwork & plastering", 0.15],
  ["Plumbing & electrical", 0.12],
  ["Flooring & finishing", 0.2],
  ["Painting & handover", 0.08],
];

/**
 * prices: API price map ({ cement: { label, unit, price, date }, labour_standard: {...}, ... }).
 * calibration: { per_sqft, n, scope } — median real cost of recent finished builds; pulls the estimate toward it.
 */
export function estimate({ sqftPerFloor, floors, bedrooms, bathrooms, tier, soil, interiors, prices = {}, calibration = null }) {
  const area = Math.max(0, sqftPerFloor) * Math.max(1, floors);
  const t0 = TIERS[tier] || TIERS.standard;
  const t = { ...t0, labour: prices[`labour_${tier}`]?.price || t0.labour };
  const soilF = (SOILS[soil] || SOILS.loamy).factor;
  const heightF = 1 + Math.max(0, floors - 2) * 0.03;
  const wetF = 1 + Math.max(0, bathrooms - bedrooms) * 0.01;

  const materials = Object.entries(QTY_PER_SQFT).map(([key, q]) => {
    const qty = Math.round(q * area * heightF);
    const p = prices[key] || FALLBACK_PRICES[key];
    return { key, label: p.label, unit: p.unit, price: p.price, date: p.date, scope: p.scope, qty, cost: qty * p.price };
  });
  const materialCost = materials.reduce((s, m) => s + m.cost, 0);
  const labour = area * t.labour;
  const finishing = area * t.finishing * wetF;
  const foundationExtra = materialCost * 0.15 * (soilF - 1) * 4;
  const interiorCost = interiors ? area * (tier === "premium" ? 1100 : tier === "standard" ? 650 : 350) : 0;
  const approvals = 75000 + area * 25;
  const base = materialCost + labour + finishing + foundationExtra + approvals + interiorCost;
  const contingency = base * 0.1;
  const modelMid = base + contingency;
  // Blend toward what similar finished homes really cost (weight grows with the number of projects, max 60%).
  let mid = modelMid;
  let calibrated = null;
  if (calibration?.per_sqft && calibration.n >= 3 && area) {
    const real = calibration.per_sqft * area + interiorCost;
    const w = Math.min(0.6, calibration.n / (calibration.n + 5));
    mid = modelMid * (1 - w) + real * w;
    calibrated = { ...calibration, weight: w, modelMid, real };
  }

  return {
    area,
    materials,
    lines: [
      { label: "Core materials", value: materialCost },
      { label: "Labour", value: labour },
      { label: "Finishing & fittings", value: finishing },
      { label: "Soil & foundation adjustment", value: foundationExtra },
      { label: "Approvals & design", value: approvals },
      ...(interiors ? [{ label: "Interiors", value: interiorCost }] : []),
      { label: "Contingency (10%)", value: contingency },
    ]
      .filter((l) => l.value > 0)
      .map((l) => ({ ...l, value: l.value * (mid / modelMid) })), // calibration scales every line so they still add up
    phases: PHASES.map(([label, share], i) => ({ label, share, value: (mid - interiorCost) * share, month: i * 2 + 1 })),
    low: mid * 0.92,
    mid,
    high: mid * 1.12,
    perSqft: area ? mid / area : 0,
    months: 8 + Math.max(0, floors - 1) * 3,
    calibrated,
  };
}
