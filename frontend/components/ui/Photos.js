"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, Images, Trash2, X } from "lucide-react";
import s from "./photos.module.css";

const MAX_MB = 5;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Pick photos for a form. `existing` = saved photos [{id, image}] (onRemoveExisting deletes them);
 * `files` = new File objects not uploaded yet.
 */
export function PhotoPicker({ files, onFiles, existing = [], onRemoveExisting, max = 12, label = "Photos", single = false, id = "photo-input" }) {
  const ref = useRef(null);
  const [error, setError] = useState("");
  const previews = useObjectUrls(files);
  const count = existing.length + files.length;

  const add = (list) => {
    const picked = [...list];
    const bad = picked.find((f) => !OK_TYPES.includes(f.type) || f.size > MAX_MB * 1024 * 1024);
    if (bad) setError(`${bad.name}: use JPG, PNG or WEBP under ${MAX_MB} MB.`);
    else setError("");
    const good = picked.filter((f) => OK_TYPES.includes(f.type) && f.size <= MAX_MB * 1024 * 1024);
    onFiles(single ? good.slice(0, 1) : [...files, ...good].slice(0, Math.max(0, max - existing.length)));
  };

  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className={s.grid}>
        {existing.map((p) => (
          <div key={p.id} className={s.thumb}>
            <img src={p.image} alt="" />
            {onRemoveExisting && (
              <button type="button" onClick={() => onRemoveExisting(p)} aria-label="Remove photo"><Trash2 size={14} /></button>
            )}
          </div>
        ))}
        {previews.map((url, i) => (
          <div key={url} className={`${s.thumb} ${s.new}`}>
            <img src={url} alt="" />
            <button type="button" onClick={() => onFiles(files.filter((_, j) => j !== i))} aria-label="Remove photo"><X size={14} /></button>
          </div>
        ))}
        {count < (single ? 1 : max) && (
          <button
            type="button"
            className={s.add}
            onClick={() => ref.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              add(e.dataTransfer.files);
            }}
          >
            <ImagePlus size={22} />
            <span>{single ? "Add" : "Add photos"}</span>
          </button>
        )}
      </div>
      <input
        ref={ref}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={!single}
        hidden
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      <span className="hint">{error ? <span style={{ color: "var(--rose)" }}>{error}</span> : `JPG, PNG or WEBP, up to ${MAX_MB} MB each${single ? "" : ` · up to ${max}`}.`}</span>
    </div>
  );
}

function useObjectUrls(files) {
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    const u = files.map((f) => URL.createObjectURL(f));
    setUrls(u);
    return () => u.forEach((x) => URL.revokeObjectURL(x));
  }, [files]);
  return urls;
}

/** Cover image with a photo-count badge; opens the full gallery. Falls back to `fallback` when there are no photos. */
export function Cover({ photos = [], height = 180, fallback, alt = "", onOpen }) {
  if (!photos.length) return fallback || null;
  return (
    <button type="button" className={s.cover} style={{ height }} onClick={onOpen} aria-label={`View ${photos.length} photo${photos.length > 1 ? "s" : ""}`}>
      <img src={photos[0].image} alt={alt} />
      {photos.length > 1 && (
        <span className={s.count}><Images size={13} /> {photos.length}</span>
      )}
    </button>
  );
}

export function Gallery({ photos, start = 0, onClose, title }) {
  const [i, setI] = useState(start);
  useEffect(() => setI(start), [start, photos]);
  useEffect(() => {
    if (!photos) return;
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((x) => (x + 1) % photos.length);
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + photos.length) % photos.length);
    };
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = "";
    };
  }, [photos, onClose]);
  if (!photos?.length) return null;
  return (
    <div className={s.lightbox} onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-label={title || "Photos"}>
      <div className={s.top}>
        <span>{title} · {i + 1} / {photos.length}</span>
        <button onClick={onClose} aria-label="Close"><X size={20} /></button>
      </div>
      <img key={photos[i].id} src={photos[i].image} alt="" className={s.big} />
      {photos.length > 1 && (
        <>
          <button className={`${s.nav} ${s.prev}`} onClick={() => setI((i - 1 + photos.length) % photos.length)} aria-label="Previous photo"><ChevronLeft size={22} /></button>
          <button className={`${s.nav} ${s.next}`} onClick={() => setI((i + 1) % photos.length)} aria-label="Next photo"><ChevronRight size={22} /></button>
          <div className={s.strip}>
            {photos.map((p, j) => (
              <button key={p.id} className={j === i ? s.on : ""} onClick={() => setI(j)} aria-label={`Photo ${j + 1}`}>
                <img src={p.image} alt="" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
