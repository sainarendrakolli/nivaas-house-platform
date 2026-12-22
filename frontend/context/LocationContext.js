"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { LOCALITIES } from "@/lib/data/localities";

const KEY = "nivaas.locality";
const DEFAULT = LOCALITIES.find((l) => l.slug === "gachibowli");
const LocationContext = createContext(null);

export function LocationProvider({ children }) {
  const [locality, setLocalityState] = useState(DEFAULT);
  const [chosen, setChosen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved?.slug) {
        setLocalityState(saved);
        setChosen(true);
      }
    } catch {}
  }, []);

  const setLocality = (loc) => {
    const slim = { id: loc.id, name: loc.name, slug: loc.slug, centre: loc.centre };
    setLocalityState(slim);
    setChosen(true);
    try {
      localStorage.setItem(KEY, JSON.stringify(slim));
    } catch {}
  };

  return <LocationContext.Provider value={{ locality, chosen, setLocality }}>{children}</LocationContext.Provider>;
}

export const useLocation = () => useContext(LocationContext);
