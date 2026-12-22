"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { providersApi } from "./api";

const PARTNER = ["developer", "interior", "shop", "land_seller", "worker", "organization"];

/** Approved providers near the chosen locality. params: { group, category, available, q } */
export function useProviders(params, { skip = false } = {}) {
  const { locality } = useLocation();
  const key = JSON.stringify(params);
  const [state, setState] = useState({ items: [], count: 0, loading: !skip, error: "" });

  useEffect(() => {
    if (skip) return;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    providersApi
      .list({ ...params, lat: locality?.centre?.lat, lng: locality?.centre?.lng })
      .then((r) => live && setState({ items: r.results.map(toCard), count: r.count, loading: false, error: "" }))
      .catch((e) => live && setState({ items: [], count: 0, loading: false, error: e.message }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, locality?.slug, skip]);

  return state;
}

/** The signed-in partner's own provider profile (null if none yet). */
export function useMyProvider() {
  const { user } = useAuth();
  const isPartner = PARTNER.includes(user?.account_type);
  const [state, setState] = useState({ provider: null, loading: isPartner, error: "" });

  const reload = useCallback(() => {
    if (!isPartner) return Promise.resolve(null);
    return providersApi
      .me()
      .then((p) => {
        setState({ provider: p, loading: false, error: "" });
        return p;
      })
      .catch((e) => {
        setState({ provider: null, loading: false, error: e.status === 404 ? "" : e.message });
        return null;
      });
  }, [isPartner]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload, setProvider: (p) => setState((s) => ({ ...s, provider: p })) };
}

/** Flatten an API provider into the shape the cards use. */
export function toCard(p) {
  const a = p.attributes || {};
  return {
    id: p.slug,
    uuid: p.id,
    name: p.display_name,
    category: p.category,
    trade: p.category_name,
    group: p.group,
    locality: p.locality?.slug,
    distance: p.distance_km,
    rating: p.rating,
    reviews: p.rating_count,
    years: p.years_experience,
    bio: p.bio,
    phone: p.phone,
    available: p.is_available,
    verified: p.verified,
    tags: a.specialities || [],
    rera: a.rera_no || "",
    priceBand: a.price_band || "",
    projects: a.projects_count ?? 0,
    dailyRate: a.daily_rate,
    languages: a.languages || [],
    dealer: a.dealer_brands || "",
    delivery: a.delivery_time || "",
    portfolio: [],
    logo: p.logo,
    photos: p.photos || [],
    style: a.style || "",
    priceFrom: a.price_from,
    fee: a.consultation_fee,
    services: a.services || [],
  };
}

export const STATUS_TONE = { draft: "badge-navy", pending: "badge-amber", approved: "", rejected: "badge-rose", suspended: "badge-rose" };

export const isModerator = (user) => !!user?.is_staff || !!user?.roles?.some((r) => r === "admin" || r === "moderator");
