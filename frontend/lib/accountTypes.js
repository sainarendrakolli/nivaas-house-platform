import { Building2, Factory, HardHat, Home, Map, Sofa, Store } from "lucide-react";

// Order matches the register dropdown.
export const ACCOUNT_TYPES = [
  { value: "customer", label: "General user", hint: "Buy a home or build one", icon: Home },
  { value: "developer", label: "Developer / builder", hint: "Show past work, list projects for sale", icon: Building2 },
  { value: "interior", label: "Interior designer / team", hint: "Show your studio and portfolio, take consultations", icon: Sofa },
  { value: "shop", label: "Shop", hint: "Paints, building materials, tiles, hardware or furniture", icon: Store },
  { value: "land_seller", label: "Land seller", hint: "List plots and land for sale", icon: Map },
  { value: "worker", label: "Worker", hint: "Mason, carpenter, electrician and more", icon: HardHat },
  { value: "organization", label: "Construction organization", hint: "Large projects, hire developers", icon: Factory },
];

export const typeLabel = (v) => ACCOUNT_TYPES.find((t) => t.value === v)?.label || "Account";

export const BUSINESS_LABEL = {
  developer: "Company name",
  interior: "Studio / team name",
  shop: "Shop name",
  land_seller: "Business or seller name",
  worker: "",
  organization: "Organization name",
};

// Fallbacks if the categories API is unreachable; the register form loads the live list.
export const SHOP_CATEGORIES = [
  { code: "paint-shop", name: "Paint shop" },
  { code: "material-supplier", name: "Building materials (cement, steel, bricks)" },
  { code: "tiles-sanitary", name: "Tiles & sanitary" },
  { code: "hardware-electrical", name: "Hardware & electrical" },
  { code: "furniture-decor", name: "Furniture, lighting & decor" },
];

export const TRADES = [
  { code: "mason", name: "Mason" },
  { code: "carpenter", name: "Carpenter" },
  { code: "electrician", name: "Electrician" },
  { code: "plumber", name: "Plumber" },
  { code: "painter", name: "Painter" },
  { code: "tiler", name: "Tiler" },
  { code: "welder", name: "Welder" },
  { code: "site-supervisor", name: "Site supervisor" },
];
