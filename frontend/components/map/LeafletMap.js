"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const HYD = [17.42, 78.42];

function pinIcon(color = "#22a087", label = "") {
  return L.divIcon({
    className: "",
    iconSize: [30, 40],
    iconAnchor: [15, 38],
    popupAnchor: [0, -34],
    html: `<div style="position:relative;width:30px;height:40px"><svg width="30" height="40" viewBox="0 0 30 40"><path d="M15 39s13-12.6 13-23A13 13 0 0 0 2 16c0 10.4 13 23 13 23z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="15" cy="15.5" r="5" fill="#fff"/></svg>${label ? `<span style="position:absolute;top:7px;left:0;width:30px;text-align:center;font:700 10px system-ui;color:${color}">${label}</span>` : ""}</div>`,
  });
}

/**
 * markers: [{ id, lat, lng, title, subtitle, href, color, label }]
 * onPick(lat, lng): click-to-pick mode (shows one draggable pin at `picked`).
 */
export default function LeafletMap({ markers = [], height = 420, onPick, picked, center, zoom = 11, onOpen }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const pickMarker = useRef(null);

  useEffect(() => {
    if (map.current || !el.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: false }).setView(center || HYD, zoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.on("focus", () => map.current.scrollWheelZoom.enable());
    map.current.on("blur", () => map.current.scrollWheelZoom.disable());
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!map.current || !onPick) return;
    const h = (e) => onPick(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6));
    map.current.on("click", h);
    return () => map.current?.off("click", h);
  }, [onPick]);

  useEffect(() => {
    if (!map.current || !onPick) return;
    if (!picked) {
      pickMarker.current?.remove();
      pickMarker.current = null;
      return;
    }
    const ll = [picked.lat, picked.lng];
    if (!pickMarker.current) {
      pickMarker.current = L.marker(ll, { icon: pinIcon("#e5484d"), draggable: true }).addTo(map.current);
      pickMarker.current.on("dragend", (e) => {
        const p = e.target.getLatLng();
        onPick(+p.lat.toFixed(6), +p.lng.toFixed(6));
      });
    } else pickMarker.current.setLatLng(ll);
  }, [picked, onPick]);

  useEffect(() => {
    if (!layer.current) return;
    layer.current.clearLayers();
    const pts = [];
    for (const m of markers) {
      if (m.lat == null || m.lng == null) continue;
      const mk = L.marker([m.lat, m.lng], { icon: pinIcon(m.color, m.label), title: m.title }).addTo(layer.current);
      const div = document.createElement("div");
      div.style.minWidth = "160px";
      const t = document.createElement("strong");
      t.textContent = m.title;
      div.appendChild(t);
      if (m.subtitle) {
        const s = document.createElement("div");
        s.style.cssText = "color:#61697d;font-size:12px;margin-top:2px";
        s.textContent = m.subtitle;
        div.appendChild(s);
      }
      if (m.href && onOpen) {
        const a = document.createElement("button");
        a.type = "button";
        a.textContent = "Open";
        a.style.cssText = "margin-top:6px;border:0;background:#22a087;color:#fff;border-radius:8px;padding:4px 10px;cursor:pointer;font-weight:600";
        a.onclick = () => onOpen(m);
        div.appendChild(a);
      }
      mk.bindPopup(div);
      pts.push([m.lat, m.lng]);
    }
    if (pts.length > 1) map.current.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
    else if (pts.length === 1) map.current.setView(pts[0], 13);
  }, [markers, onOpen]);

  return <div ref={el} style={{ height, width: "100%", borderRadius: 14, overflow: "hidden", border: "1px solid var(--border)", zIndex: 0 }} />;
}
