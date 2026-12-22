"use client";

import { useCallback } from "react";
import { useLocation } from "@/context/LocationContext";
import { km } from "./format";
import { localityBySlug } from "./data/localities";

export function useNear() {
  const { locality } = useLocation();
  const dist = useCallback((slug) => km(locality?.centre, localityBySlug(slug)?.centre), [locality]);
  const byDistance = useCallback((list, key = "locality") => [...list].sort((a, b) => (dist(a[key]) ?? 99) - (dist(b[key]) ?? 99)), [dist]);
  return { locality, dist, byDistance };
}

export const locName = (slug) => localityBySlug(slug)?.name || slug;
