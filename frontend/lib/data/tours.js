// Tour = scenes (rooms) + hotspots (arrows), same shape as tours / tour_scenes / tour_hotspots tables.
// Scenes without panorama_url are drawn by <RoomScene>; with one, the viewer pans the photo instead.

const PALETTES = [
  { wall: "#efe9df", accent: "#1e3a5c", wood: "#b07a4f", fabric: "#22a087", floor: "#d9c9b0" },
  { wall: "#e9eef2", accent: "#2b4f78", wood: "#8a5a3b", fabric: "#c76b4a", floor: "#cbbba3" },
  { wall: "#f3ede6", accent: "#5b4636", wood: "#c69463", fabric: "#6e56cf", floor: "#e2d5c1" },
  { wall: "#edf1ea", accent: "#33543f", wood: "#9b6b43", fabric: "#d9a441", floor: "#d6c6ad" },
];

function layoutFor(bhk) {
  const beds = Math.max(1, Math.min(4, bhk));
  const rooms = [
    { key: "living", type: "living", name: "Living room" },
    { key: "kitchen", type: "kitchen", name: "Kitchen" },
    { key: "balcony", type: "balcony", name: "Balcony" },
  ];
  for (let i = 1; i <= beds; i++)
    rooms.push({ key: `bed${i}`, type: "bedroom", name: i === 1 ? "Master bedroom" : `Bedroom ${i}` });
  rooms.push({ key: "bath", type: "bathroom", name: "Bathroom" });
  return rooms;
}

// Arrow positions are in scene coordinates (1600 × 900): x along the panorama, y on the floor.
const SLOTS = [
  { x: 260, y: 760 },
  { x: 1340, y: 760 },
  { x: 800, y: 700 },
  { x: 520, y: 690 },
  { x: 1080, y: 690 },
  { x: 160, y: 640 },
  { x: 1440, y: 640 },
  { x: 800, y: 820 },
];

export function makeTour(id, bhk = 2, paletteIndex = 0) {
  const rooms = layoutFor(bhk);
  const palette = PALETTES[paletteIndex % PALETTES.length];
  const links = { living: rooms.filter((r) => r.key !== "living").map((r) => r.key) };

  const scenes = rooms.map((r) => {
    const targets = r.key === "living" ? links.living : ["living", ...(r.key === "bed1" ? ["bath"] : [])];
    return {
      id: `${id}-${r.key}`,
      key: r.key,
      room_name: r.name,
      type: r.type,
      palette,
      panorama_url: null,
      hotspots: targets.map((t, i) => ({
        target: `${id}-${t}`,
        label: rooms.find((x) => x.key === t).name,
        ...SLOTS[i % SLOTS.length],
      })),
    };
  });
  return { id, start: scenes[0].id, scenes };
}

/** Room names partners pick from when uploading walkthrough photos (they can also type their own). */
export const ROOM_NAMES = ["Living room", "Kitchen", "Dining", "Master bedroom", "Bedroom 2", "Bedroom 3", "Bedroom 4", "Bathroom", "Balcony", "Pooja room", "Kids room", "Study", "Utility", "Entrance", "Terrace", "Exterior"];

const typeFor = (room) => {
  const r = room.toLowerCase();
  if (r.includes("kitchen")) return "kitchen";
  if (r.includes("bed") || r.includes("kids")) return "bedroom";
  if (r.includes("bath") || r.includes("toilet")) return "bathroom";
  if (r.includes("balcony") || r.includes("terrace")) return "balcony";
  return "living";
};

/** True if any photo is tagged with a room. */
export const hasRoomPhotos = (photos = []) => photos.some((p) => p.room);

/** Distinct room names in upload order. */
export const roomsOf = (photos = []) => [...new Set(photos.filter((p) => p.room).map((p) => p.room))];

/**
 * Build a walkthrough from real room photos: one scene per photo. The first room is the hub with arrows to
 * every other room; each room has arrows back to the hub, to its next view and to the next room.
 */
export function photoTour(id, photos = []) {
  const tagged = photos.filter((p) => p.room).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const order = roomsOf(tagged);
  const byRoom = order.map((r) => tagged.filter((p) => p.room === r));
  const scenes = [];
  byRoom.forEach((list, ri) =>
    list.forEach((p, vi) =>
      scenes.push({ id: `${id}-${p.id}`, room: order[ri], ri, vi, room_name: list.length > 1 ? `${order[ri]} · view ${vi + 1}` : order[ri], type: typeFor(order[ri]), panorama_url: p.image, hotspots: [] })
    )
  );
  const first = (ri) => scenes.find((s) => s.ri === ri);
  for (const s of scenes) {
    const targets = [];
    const add = (t, label) => t && t.id !== s.id && !targets.some((x) => x.target === t.id) && targets.push({ target: t.id, label });
    if (s.ri === 0 && s.vi === 0) order.slice(1).forEach((r, i) => add(first(i + 1), r));
    else add(first(0), order[0]);
    add(scenes.find((x) => x.ri === s.ri && x.vi === s.vi + 1), `${s.room} · next view`);
    if (s.ri + 1 < order.length) add(first(s.ri + 1), order[s.ri + 1]);
    s.hotspots = targets.slice(0, SLOTS.length).map((t, i) => ({ ...t, ...SLOTS[i] }));
  }
  return { id, start: scenes[0]?.id, scenes };
}
