"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Pause, Play } from "lucide-react";
import { CLIP_SECONDS, HERO_CLIPS } from "@/lib/heroMedia";
import ConstructionHero from "./ConstructionHero";
import s from "./HeroReel.module.css";

export default function HeroReel() {
  const refs = useRef([]);
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [failed, setFailed] = useState(() => new Set());
  const [ready, setReady] = useState(false);

  const usable = HERO_CLIPS.map((_, i) => i).filter((i) => !failed.has(i));
  const allFailed = usable.length === 0;

  const next = useCallback(() => {
    setActive((a) => {
      const order = HERO_CLIPS.map((_, i) => (a + 1 + i) % HERO_CLIPS.length).filter((i) => !failed.has(i));
      return order[0] ?? a;
    });
    setProgress(0);
  }, [failed]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);

  useEffect(() => {
    refs.current.forEach((v, i) => {
      if (!v) return;
      if (i === active && playing) {
        v.play().catch(() => {});
      } else {
        v.pause();
        if (i !== active) v.currentTime = 0;
      }
    });
  }, [active, playing]);

  useEffect(() => {
    if (failed.has(active) && !allFailed) next();
  }, [failed, active, allFailed, next]);

  const onTime = (i) => (e) => {
    if (i !== active) return;
    const v = e.currentTarget;
    const len = Math.min(v.duration || CLIP_SECONDS, CLIP_SECONDS);
    setProgress(Math.min(1, v.currentTime / len));
    if (v.currentTime >= len) next();
  };

  const onError = (i) => () => setFailed((f) => new Set(f).add(i));

  if (allFailed) return <ConstructionHero />;

  const clip = HERO_CLIPS[active];
  const overall = (active + progress) / HERO_CLIPS.length;

  return (
    <div className={s.wrap}>
      <div className={s.stage}>
        {HERO_CLIPS.map((c, i) => (
          <video
            key={c.id}
            ref={(el) => (refs.current[i] = el)}
            className={`${s.video} ${i === active ? s.on : ""}`}
            muted
            playsInline
            preload={i === active || i === (active + 1) % HERO_CLIPS.length ? "auto" : "metadata"}
            onTimeUpdate={onTime(i)}
            onEnded={() => i === active && next()}
            onLoadedData={() => i === 0 && setReady(true)}
            aria-hidden="true"
          >
            {c.sources.map((src) => (
              <source key={src} src={src} type="video/mp4" onError={(e) => e.currentTarget === e.currentTarget.parentElement.lastElementChild && onError(i)()} />
            ))}
          </video>
        ))}
        {!ready && <div className={`skeleton ${s.loading}`} />}
        <div className={s.shade} />
        <p key={clip.id} className={s.caption}>{clip.caption}</p>
        <button className={s.toggle} onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause video" : "Play video"}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
      </div>

      <div className={s.panel}>
        <div className="row-between">
          <span className={s.now}>
            <span className={s.pulse} /> {clip.stage}
          </span>
          <span className="muted small">From plot to keys</span>
        </div>
        <div className={s.track}>
          <div className={s.fill} style={{ width: `${overall * 100}%` }} />
        </div>
        <div className={s.steps}>
          {HERO_CLIPS.map((c, i) => (
            <button
              key={c.id}
              className={i <= active ? s.done : ""}
              onClick={() => {
                setActive(i);
                setProgress(0);
              }}
              disabled={failed.has(i)}
            >
              {i < active && <CheckCircle2 size={12} />}
              {c.stage}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
