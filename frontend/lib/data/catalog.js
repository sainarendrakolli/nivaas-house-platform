// Shared helpers for catalog data. All listings now come from the API (what partners publish).
export const TRADES = ["Mason", "Carpenter", "Electrician", "Plumber", "Painter", "Tiler", "Welder", "Site supervisor"];

/** Named paint swatches; any other colour a shop types is resolved by lib/listings colourHex(). */
export const SWATCH_HEX = { white: "#f7f5ef", ivory: "#efe6d2", sage: "#b7c7a8", terracotta: "#c7714f", navy: "#2a3f5f", sky: "#a9c8de", blush: "#e8c3bd", charcoal: "#3b3f46" };

/** Unit grid for a listing: towers → floors → units (every unit shows as available until unit inventory ships). */
export function towers(id, names, floors, perFloor, bhks, basePrice, sqftByBhk) {
  return names.map((t, ti) => ({
    name: t,
    floors: Array.from({ length: floors }, (_, f) => {
      const number = floors - f;
      return {
        number,
        units: Array.from({ length: perFloor }, (_, u) => {
          const bhk = bhks[u % bhks.length];
          const sqft = sqftByBhk[bhk];
          return {
            id: `${id}-${t}${number}0${u + 1}`,
            unitNo: `${t}-${number}0${u + 1}`,
            bhk,
            carpet: Math.round(sqft * 0.72),
            builtUp: sqft,
            facing: ["East", "West", "North", "South"][(u + ti) % 4],
            price: Math.round((basePrice * sqft * (1 + number * 0.006)) / 1e4) * 1e4,
            status: "available",
            tour: { id: `${id}-${bhk}bhk`, bhk, pal: ti + u },
          };
        }),
      };
    }),
  }));
}

export function propertySummary(p) {
  const units = p.towers.flatMap((t) => t.floors.flatMap((f) => f.units));
  const avail = units.filter((u) => u.status === "available");
  const pool = avail.length ? avail : units;
  const prices = pool.map((u) => u.price);
  return {
    priceMin: Math.min(...prices),
    priceMax: Math.max(...prices),
    bhks: [...new Set(units.map((u) => u.bhk))].sort(),
    sqftMin: Math.min(...units.map((u) => u.builtUp)),
    sqftMax: Math.max(...units.map((u) => u.builtUp)),
    available: avail.length,
    total: units.length,
  };
}

