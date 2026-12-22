"use client";

import { useEffect, useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { useLocation } from "@/context/LocationContext";
import { geoApi } from "@/lib/api";
import { LOCALITIES } from "@/lib/data/localities";
import s from "./LocalityPicker.module.css";

export default function LocalityPicker({ compact = false, onPick }) {
  const { locality, chosen, setLocality } = useLocation();
  const [all, setAll] = useState(LOCALITIES);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    geoApi.localities().then((r) => r?.length && setAll(r)).catch(() => {});
  }, []);

  const matches = all.filter((l) => l.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);

  const choose = (loc) => {
    setLocality(loc);
    setQ("");
    setOpen(false);
    setMsg("");
    onPick?.(loc);
  };

  const detect = () => {
    if (!navigator.geolocation) return setMsg("Location isn't available in this browser.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          choose(await geoApi.resolve(coords.latitude.toFixed(5), coords.longitude.toFixed(5)));
        } catch (e) {
          setMsg(e.message);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setMsg("Location permission denied. Pick your area instead.");
      },
      { timeout: 10000 }
    );
  };

  return (
    <div className={`${s.wrap} ${compact ? s.compact : ""}`}>
      <div className={s.box}>
        <MapPin size={compact ? 16 : 18} className={s.pin} />
        <input
          id={compact ? "locality-search-compact" : "locality-search"}
          className={s.input}
          placeholder={chosen ? `${locality.name}, Hyderabad` : "Where do you want your home? e.g. Gachibowli"}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          aria-label="Search locality"
          autoComplete="off"
        />
        <button className={compact ? "icon-btn" : "btn btn-outline btn-sm"} onClick={detect} disabled={locating} title="Use my location" id="locality-detect">
          {locating ? <span className="spinner" /> : <LocateFixed size={15} />}
          {!compact && "Near me"}
        </button>
      </div>
      {open && matches.length > 0 && (
        <ul className={s.list} role="listbox">
          {matches.map((l) => (
            <li key={l.slug}>
              <button onMouseDown={() => choose(l)} className={s.item}>
                <span>
                  <MapPin size={14} /> {l.name}
                </span>
                <span className="muted tiny">{l.pincode}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {msg && <p className={`muted small ${s.msg}`}>{msg}</p>}
    </div>
  );
}
