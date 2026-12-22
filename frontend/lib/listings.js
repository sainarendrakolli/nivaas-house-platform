"use client";

import { useEffect, useState } from "react";
import { useLocation } from "@/context/LocationContext";
import { listingsApi } from "./api";
import { SWATCH_HEX } from "./data/catalog";

/** Public listings from partners (lands, products, listings, portfolio), nearest first when located. */
export function useListings(kind, params = {}, { near = false, skip = false } = {}) {
  const { locality } = useLocation();
  const key = JSON.stringify(params);
  const [state, setState] = useState({ items: [], loading: !skip, error: "" });
  useEffect(() => {
    if (skip) return;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    const loc = near && locality?.centre ? { lat: locality.centre.lat, lng: locality.centre.lng } : {};
    listingsApi
      .list(kind, { ...params, ...loc })
      .then((r) => live && setState({ items: r.results, loading: false, error: "" }))
      .catch((e) => live && setState({ items: [], loading: false, error: e.message }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, key, skip, near ? locality?.slug : null]);
  return state;
}

/** A colour name a shop typed ("Ivory", "sage green", "#c76b4a") → something CSS can paint. */
export function colourHex(name = "") {
  const n = name.trim().toLowerCase();
  if (SWATCH_HEX[n]) return SWATCH_HEX[n];
  const first = n.split(/\s+/)[0];
  if (SWATCH_HEX[first]) return SWATCH_HEX[first];
  if (typeof CSS !== "undefined" && CSS.supports?.("color", n.replace(/\s+/g, ""))) return n.replace(/\s+/g, "");
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 45% 62%)`;
}

/** General (cover) photos first, then room photos. */
export const coverFirst = (photos = []) => [...photos.filter((p) => !p.room), ...photos.filter((p) => p.room)];
