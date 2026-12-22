// Mirrors backend seed_geo. Used for distance sorting and as an offline fallback.
const raw = [
  ["Gachibowli", 17.4401, 78.3489, "500032"],
  ["HITEC City", 17.4483, 78.3915, "500081"],
  ["Kondapur", 17.46, 78.357, "500084"],
  ["Madhapur", 17.4483, 78.3915, "500081"],
  ["Kukatpally", 17.4948, 78.3996, "500072"],
  ["Miyapur", 17.4968, 78.3614, "500049"],
  ["Banjara Hills", 17.4156, 78.4347, "500034"],
  ["Jubilee Hills", 17.4325, 78.4073, "500033"],
  ["Manikonda", 17.4045, 78.387, "500089"],
  ["Narsingi", 17.388, 78.356, "500075"],
  ["Kokapet", 17.395, 78.333, "500075"],
  ["Tellapur", 17.463, 78.285, "502032"],
  ["Begumpet", 17.4448, 78.4664, "500016"],
  ["Secunderabad", 17.4399, 78.4983, "500003"],
  ["Kompally", 17.539, 78.487, "500014"],
  ["Uppal", 17.4058, 78.5591, "500039"],
  ["LB Nagar", 17.3457, 78.5522, "500074"],
  ["Shamshabad", 17.2403, 78.4294, "501218"],
];

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const LOCALITIES = raw.map(([name, lat, lng, pincode]) => ({
  id: slugify(name),
  name,
  slug: slugify(name),
  pincode,
  city: "hyderabad",
  centre: { lat, lng },
}));

export const localityBySlug = (slug) => LOCALITIES.find((l) => l.slug === slug);
