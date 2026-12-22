"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, ChevronLeft, ChevronRight, Expand, Hand, Minimize, Minus, Plus } from "lucide-react";
import { makeTour } from "@/lib/data/tours";
import RoomScene from "./RoomScene";
import s from "./tour.module.css";

const SPAN = 25; // the scene is 125% of the viewport wide; this much can be panned

export default function TourViewer({ spec, tour: given, title }) {
  const tour = useMemo(() => given || makeTour(spec.id, spec.bhk, spec.pal), [given, spec]);
  const [sceneId, setSceneId] = useState(tour.start);
  const [pan, setPan] = useState(-SPAN / 2);
  const [zoom, setZoom] = useState(1);
  const [leaving, setLeaving] = useState(null);
  const [full, setFull] = useState(false);
  const wrap = useRef(null);
  const drag = useRef(null);

  useEffect(() => {
    setSceneId(tour.start);
    setPan(-SPAN / 2);
  }, [tour.id, tour.start]);

  const scene = tour.scenes.find((x) => x.id === sceneId) || tour.scenes[0];
  const index = tour.scenes.indexOf(scene);

  const go = useCallback(
    (id, origin) => {
      if (leaving || id === sceneId) return;
      setLeaving(origin || { x: 50, y: 60 });
      setTimeout(() => {
        setSceneId(id);
        setPan(-SPAN / 2);
        setLeaving(null);
      }, 380);
    },
    [leaving, sceneId]
  );

  const clampPan = (v) => Math.max(-SPAN, Math.min(0, v));

  const onDown = (e) => {
    if (e.target.closest("button")) return;
    drag.current = { x: e.clientX, pan };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const w = wrap.current.offsetWidth;
    setPan(clampPan(drag.current.pan + ((e.clientX - drag.current.x) / w) * 100));
  };
  const onUp = () => (drag.current = null);

  const onKey = (e) => {
    if (e.key === "ArrowLeft") setPan((p) => clampPan(p + 4));
    if (e.key === "ArrowRight") setPan((p) => clampPan(p - 4));
  };

  useEffect(() => {
    if (!full) return;
    const esc = (e) => e.key === "Escape" && setFull(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [full]);

  return (
    <div className={`${s.viewer} ${full ? s.full : ""}`}>
      <div
        ref={wrap}
        className={s.viewport}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        tabIndex={0}
        aria-label={`Room tour${title ? ` of ${title}` : ""}: ${scene.room_name}. Use left and right arrow keys to look around.`}
      >
        <div
          key={scene.id}
          className={`${s.scene} ${leaving ? s.leaving : s.entering}`}
          style={{
            transform: `translateX(${pan}%) scale(${zoom})`,
            transformOrigin: leaving ? `${leaving.x}% ${leaving.y}%` : "50% 55%",
          }}
        >
          {scene.panorama_url ? (
            <img src={scene.panorama_url} alt="" className={s.pano} draggable={false} />
          ) : (
            <RoomScene type={scene.type} palette={scene.palette} />
          )}
          {scene.hotspots.map((h) => (
            <button
              key={h.target}
              className={s.hotspot}
              style={{ left: `${(h.x / 1600) * 100}%`, top: `${(h.y / 900) * 100}%` }}
              onClick={() => go(h.target, { x: (h.x / 1600) * 100, y: (h.y / 900) * 100 })}
              aria-label={`Go to ${h.label}`}
            >
              <span className={s.ring} />
              <span className={s.arrow}>
                <ArrowUp size={20} />
              </span>
              <span className={s.hotLabel}>{h.label}</span>
            </button>
          ))}
        </div>

        <div className={s.topLeft}>
          <strong>{scene.room_name}</strong>
          <span>
            Room {index + 1} of {tour.scenes.length}
          </span>
        </div>
        <div className={s.topRight}>
          <button onClick={() => setZoom((z) => Math.min(1.5, z + 0.15))} aria-label="Zoom in">
            <Plus size={16} />
          </button>
          <button onClick={() => setZoom((z) => Math.max(1, z - 0.15))} aria-label="Zoom out">
            <Minus size={16} />
          </button>
          <button onClick={() => setFull(!full)} aria-label={full ? "Exit full screen" : "Full screen"}>
            {full ? <Minimize size={16} /> : <Expand size={16} />}
          </button>
        </div>
        <button className={`${s.side} ${s.sideL}`} onClick={() => go(tour.scenes[(index - 1 + tour.scenes.length) % tour.scenes.length].id)} aria-label="Previous room">
          <ChevronLeft size={20} />
        </button>
        <button className={`${s.side} ${s.sideR}`} onClick={() => go(tour.scenes[(index + 1) % tour.scenes.length].id)} aria-label="Next room">
          <ChevronRight size={20} />
        </button>
        <div className={s.hint}>
          <Hand size={14} /> Drag to look around · tap arrows to walk
        </div>
      </div>
      <div className={s.rooms}>
        {tour.scenes.map((sc) => (
          <button key={sc.id} className={`chip ${sc.id === scene.id ? "active" : ""}`} onClick={() => go(sc.id)}>
            {sc.room_name}
          </button>
        ))}
      </div>
    </div>
  );
}
