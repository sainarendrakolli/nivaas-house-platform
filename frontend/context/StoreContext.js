"use client";

// App-wide store. Wishlist, build project, orders and conversations live in the backend (per account, any device);
// the cart stays in this browser until checkout. Also loads the public catalog (lands, homes) from the API.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { towers } from "@/lib/data/catalog";
import { coverFirst } from "@/lib/listings";
import { listingsApi, meApi, ordersApi, threadsApi } from "@/lib/api";
import { isPartner, useAuth } from "./AuthContext";

const StoreContext = createContext(null);
const NO_BUILD = { landId: null, landTitle: null, landLocality: null, landArea: null, ownPlot: null, developerId: null, developerName: null, estimate: null };

const fromApiBuild = (b) => ({
  landId: b.land_id || null,
  landTitle: b.land?.title || null,
  landLocality: b.land?.locality || null,
  landArea: b.land?.area_sqyd || null,
  ownPlot: b.own_plot?.area_sqyd || null,
  developerId: b.developer || null,
  developerName: b.developer_name || null,
  estimate: b.estimate && Object.keys(b.estimate).length ? b.estimate : null,
});

export function StoreProvider({ children }) {
  const { user } = useAuth();
  const customer = !!user && !isPartner(user);
  const cartKey = `nivaas.cart.${user?.email || "guest"}`;

  // ---- cart (this browser) ----
  const [cart, setCart] = useState([]);
  const cartLoaded = useRef(null);
  useEffect(() => {
    try {
      setCart(JSON.parse(localStorage.getItem(cartKey)) || []);
    } catch {
      setCart([]);
    }
    cartLoaded.current = cartKey;
  }, [cartKey]);
  useEffect(() => {
    if (cartLoaded.current !== cartKey) return;
    try {
      localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch {}
  }, [cart, cartKey]);

  // ---- account data (backend) ----
  const [wishlist, setWishlist] = useState([]);
  const [build, setBuildState] = useState(NO_BUILD);
  const [orders, setOrders] = useState([]);
  const [threads, setThreads] = useState([]);
  const [unread, setUnread] = useState({ messages: 0, inbox: 0, new_orders: 0 });

  const reloadOrders = useCallback(() => ordersApi.mine().then((r) => setOrders(r.results)).catch(() => {}), []);
  const reloadThreads = useCallback(() => threadsApi.list({ box: "sent" }).then((r) => setThreads(r.results)).catch(() => {}), []);
  const reloadUnread = useCallback(() => threadsApi.unread().then(setUnread).catch(() => {}), []);

  useEffect(() => {
    setWishlist([]);
    setBuildState(NO_BUILD);
    setOrders([]);
    setThreads([]);
    setUnread({ messages: 0, inbox: 0, new_orders: 0 });
    if (!user) return;
    reloadUnread();
    if (customer) {
      meApi.wishlist().then((r) => setWishlist(r.map((w) => ({ type: w.item_type, id: w.item_id, at: w.created_at })))).catch(() => {});
      meApi.build().then((b) => setBuildState(fromApiBuild(b))).catch(() => {});
      reloadOrders();
      reloadThreads();
    }
    const t = setInterval(reloadUnread, 45000);
    return () => clearInterval(t);
  }, [user?.email, customer, reloadOrders, reloadThreads, reloadUnread]); // eslint-disable-line react-hooks/exhaustive-deps

  const inWish = useCallback((type, id) => wishlist.some((w) => w.type === type && w.id === String(id)), [wishlist]);
  const toggleWish = useCallback(
    (type, id) => {
      id = String(id);
      const had = wishlist.some((w) => w.type === type && w.id === id);
      setWishlist((l) => (had ? l.filter((w) => !(w.type === type && w.id === id)) : [...l, { type, id, at: new Date().toISOString() }]));
      (had ? meApi.removeWish(type, id) : meApi.addWish(type, id)).catch(() =>
        setWishlist((l) => (had ? [...l, { type, id }] : l.filter((w) => !(w.type === type && w.id === id))))
      );
    },
    [wishlist]
  );

  /** Accepts the page-level shape ({ landId, ownPlot, developerId, estimate, … }) and saves it to the build project. */
  const setBuild = useCallback((b) => {
    setBuildState((s) => ({ ...s, ...b }));
    const body = {};
    if ("landId" in b) body.land_id = b.landId || null;
    if ("ownPlot" in b) body.own_plot = b.ownPlot ? { area_sqyd: Number(b.ownPlot) } : {};
    if ("developerId" in b) body.developer = b.developerId || null;
    if ("estimate" in b) body.estimate = b.estimate || {};
    if (Object.keys(body).length) return meApi.saveBuild(body).then((r) => setBuildState(fromApiBuild(r))).catch(() => {});
  }, []);

  const api = useMemo(
    () => ({
      inWish,
      toggleWish,
      addToCart: (item) =>
        setCart((c) => {
          const existing = c.find((x) => x.key === item.key);
          return existing ? c.map((x) => (x.key === item.key ? { ...x, qty: x.qty + (item.qty || 1) } : x)) : [...c, { qty: 1, ...item }];
        }),
      setQty: (k, qty) => setCart((c) => (qty <= 0 ? c.filter((x) => x.key !== k) : c.map((x) => (x.key === k ? { ...x, qty } : x)))),
      clearCart: () => setCart([]),
      /** Checkout: one order per shop, priced by the server. Returns the created orders. */
      placeOrder: async ({ address, phone, note }) => {
        const items = cart.filter((c) => c.product).map((c) => ({ product: c.product, variant: c.variant || "", colour: c.colour || "", qty: c.qty }));
        const made = await ordersApi.place({ items, address, phone, note });
        setCart([]);
        reloadOrders();
        return made;
      },
      /** Enquiry, booking or job request → a conversation with the partner. */
      startThread: async (body) => {
        const t = await threadsApi.create(body);
        reloadThreads();
        return t;
      },
      saveEstimate: (e) => setBuild({ estimate: e }),
      setBuild,
      reloadOrders,
      reloadThreads,
      reloadUnread,
    }),
    [inWish, toggleWish, cart, setBuild, reloadOrders, reloadThreads, reloadUnread]
  );

  // ---- public catalog ----
  const [remote, setRemote] = useState({ lands: [], listings: [] });
  const reloadCatalog = useCallback(() => {
    Promise.allSettled([listingsApi.list("lands"), listingsApi.list("listings")]).then(([l, h]) =>
      setRemote({
        lands: l.status === "fulfilled" ? l.value.results.map(apiLand) : [],
        listings: h.status === "fulfilled" ? h.value.results.map(apiListing) : [],
      })
    );
  }, []);
  useEffect(() => {
    reloadCatalog();
  }, [reloadCatalog, user?.email]);

  const catalog = useMemo(() => {
    const devs = new Map(remote.listings.map((l) => [l.developer, l.dev]));
    return { developers: [...devs.values()], lands: remote.lands || [], properties: remote.listings };
  }, [remote]);

  const estimates = build.estimate?.mid ? [build.estimate] : [];
  const value = { cart, wishlist, build, orders, threads, unread, estimates, ...api, catalog, reloadCatalog };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

const days = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 864e5));

export function apiLand(l) {
  return {
    id: l.id,
    title: l.title,
    locality: l.locality?.slug,
    type: l.land_type,
    areaSqyd: l.area_sqyd,
    price: l.price,
    facing: l.facing || "—",
    road: l.road || "",
    tags: [l.approvals, ...(l.features || [])].filter(Boolean),
    description: l.description,
    days: days(l.created_at),
    featured: l.featured,
    seller: l.provider?.name,
    sellerSlug: l.provider?.slug,
    phone: l.provider?.phone,
    verified: l.provider?.verified,
    photos: l.photos || [],
    pin: l.pin,
  };
}

/** Real unit inventory → towers → floors (top first) → units, in the shape the home pages use. */
function towersFromUnits(l) {
  const by = {};
  for (const u of l.units || []) ((by[u.tower] ||= {})[u.floor] ||= []).push(u);
  return Object.keys(by)
    .sort()
    .map((t, ti) => ({
      name: t,
      floors: Object.keys(by[t])
        .map(Number)
        .sort((a, b) => b - a)
        .map((n) => ({
          number: n,
          units: by[t][n].map((u, i) => ({
            id: u.id, unitNo: u.unit_no, bhk: u.bhk, carpet: u.carpet_sqft, builtUp: u.built_up_sqft, facing: u.facing, price: u.price, status: u.status,
            tour: { id: `${l.id}-${u.bhk}bhk`, bhk: u.bhk, pal: ti + i },
          })),
        })),
    }));
}

export function apiListing(l) {
  const dev = l.provider || {};
  return {
    id: l.id,
    title: l.title,
    kind: l.kind,
    developer: `p:${dev.slug}`,
    dev: { id: `p:${dev.slug}`, slug: dev.slug, name: dev.name, rating: 0, verified: dev.verified, logo: dev.logo },
    locality: l.locality?.slug,
    possession: l.possession,
    amenities: l.amenities || [],
    rera: l.rera_no || "",
    description: l.description,
    photos: coverFirst(l.photos || []),
    pin: l.pin,
    towers: l.units?.length ? towersFromUnits(l) : towers(l.id, ["A"], l.floors || 1, l.units_per_floor || 1, [l.bhk || 2], l.price_per_sqft, { [l.bhk || 2]: l.built_up_sqft }),
  };
}
export const useStore = () => useContext(StoreContext);
