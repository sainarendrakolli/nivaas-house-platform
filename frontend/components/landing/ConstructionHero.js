"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import s from "./ConstructionHero.module.css";

const CYCLE = 13000;
const STAGES = [
  { label: "Foundation", from: 0, to: 0.16 },
  { label: "Structure", from: 0.16, to: 0.52 },
  { label: "Walls & roof", from: 0.52, to: 0.7 },
  { label: "Finishing", from: 0.7, to: 0.86 },
  { label: "Handover", from: 0.86, to: 1 },
];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const easeOut = (x) => 1 - (1 - x) ** 3;
const back = (x) => {
  const c = 1.7;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

function useCycle() {
  const [t, setT] = useState(0);
  const [clock, setClock] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setT(0.93);
      return;
    }
    let raf;
    let paused = false;
    let start = performance.now();
    let pausedAt = 0;
    const loop = (now) => {
      const el = now - start;
      setT((el % CYCLE) / CYCLE);
      setClock(el / 1000);
      if (!paused) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && paused) {
        paused = false;
        start += performance.now() - pausedAt;
        raf = requestAnimationFrame(loop);
      } else if (!e.isIntersecting && !paused) {
        paused = true;
        pausedAt = performance.now();
        cancelAnimationFrame(raf);
      }
    });
    if (ref.current) io.observe(ref.current);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);
  return [t, clock, ref];
}

const COLS = [120, 200, 310, 390];

export default function ConstructionHero() {
  const [t, clock, ref] = useCycle();
  const fade = t > 0.965 ? 1 - seg(t, 0.965, 1) : seg(t, 0, 0.03);

  const slab0 = easeOut(seg(t, 0.06, 0.15));
  const cols0 = easeOut(seg(t, 0.15, 0.27));
  const slab1 = easeOut(seg(t, 0.27, 0.32));
  const cols1 = easeOut(seg(t, 0.33, 0.44));
  const slab2 = easeOut(seg(t, 0.44, 0.5));
  const roof = back(seg(t, 0.56, 0.66));
  const paint0 = seg(t, 0.68, 0.76);
  const paint1 = seg(t, 0.74, 0.82);
  const windows = back(seg(t, 0.79, 0.86));
  const land = easeOut(seg(t, 0.84, 0.92));
  const badge = back(seg(t, 0.9, 0.95));
  const crane = seg(t, 0.02, 0.07) * (1 - seg(t, 0.62, 0.7));
  const marks = 1 - seg(t, 0.12, 0.18);
  const glow = t > 0.88 ? 0.5 + 0.5 * Math.sin(clock * 3) : 0;

  const swing = Math.sin(clock * 1.6);
  const trolleyX = 360 + 90 * swing;
  const hookY = 150 + 55 * Math.sin(clock * 1.6 + 1.2);
  const walker = 160 + 200 * (0.5 + 0.5 * Math.sin(clock * 0.9));
  const step = Math.sin(clock * 9) * 4;

  const brickRows = (y0, rows, h, start, end) =>
    Array.from({ length: rows }, (_, i) => {
      const r = seg(t, start + ((end - start) * i) / rows, start + ((end - start) * (i + 1)) / rows);
      const y = y0 - (i + 1) * h;
      return r > 0 ? (
        <rect key={i} x="125" y={y + (1 - r) * -8} width="270" height={h} fill="url(#brick)" opacity={r} />
      ) : null;
    });

  const stage = STAGES.find((st) => t >= st.from && t < st.to) || STAGES[4];

  return (
    <div className={s.wrap} ref={ref}>
      <svg viewBox="0 0 560 420" className={s.svg} role="img" aria-label="Animation of a house being built from foundation to handover">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e3f3ee" />
            <stop offset="1" stopColor="#fbfaf6" />
          </linearGradient>
          <pattern id="brick" width="26" height="13" patternUnits="userSpaceOnUse">
            <rect width="26" height="13" fill="#c46b4c" />
            <path d="M0 6.5h26M13 0v6.5M0 6.5v6.5M26 6.5v6.5" stroke="#e7b9a4" strokeWidth="1" />
          </pattern>
          <pattern id="lattice" width="10" height="12" patternUnits="userSpaceOnUse">
            <path d="M0 0l10 12M10 0 0 12" stroke="#d99a1b" strokeWidth="1.2" />
          </pattern>
          <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d8eef4" />
            <stop offset="1" stopColor="#a9cfdd" />
          </linearGradient>
          <clipPath id="wall0">
            <rect x="125" y="250" width={270 * paint0} height="78" />
          </clipPath>
          <clipPath id="wall1">
            <rect x="125" y="168" width={270 * paint1} height="72" />
          </clipPath>
        </defs>

        <rect width="560" height="420" fill="url(#sky)" />

        {/* sun + clouds */}
        <g opacity={0.35 + 0.65 * land}>
          <circle cx="88" cy={130 - 50 * land} r="26" fill="#ffd27a" />
          <circle cx="88" cy={130 - 50 * land} r="40" fill="#ffd27a" opacity="0.25" />
        </g>
        {[0, 1].map((i) => {
          const x = ((clock * (12 + i * 6) + i * 300) % 700) - 120;
          return (
            <g key={i} transform={`translate(${x} ${40 + i * 38})`} fill="#fff" opacity="0.9">
              <ellipse cx="30" cy="14" rx="30" ry="12" />
              <ellipse cx="55" cy="10" rx="22" ry="12" />
              <ellipse cx="12" cy="16" rx="16" ry="9" />
            </g>
          );
        })}

        {/* ground */}
        <rect y="340" width="560" height="80" fill="#e8e1d2" />
        <rect y="340" width="560" height="4" fill="#d8cfbc" />
        <g opacity={land}>
          <rect y="352" width="560" height="68" fill="#cfe3c4" opacity="0.6" />
          <path d="M244 340h32l26 80h-84z" fill="#efe9dc" />
        </g>

        <g opacity={fade}>
          {/* site markings + soil */}
          <g opacity={marks}>
            <rect x="118" y="326" width="284" height="14" fill="none" stroke="#1e3a5c" strokeWidth="1.5" strokeDasharray="6 5" strokeDashoffset={-clock * 20} />
            <path d="M40 340q30-34 70 0z" fill="#b89a74" />
            <path d="M70 340q20-20 40 0z" fill="#a4855f" />
          </g>

          {/* structure */}
          <rect x={260 - 142 * slab0} y="328" width={284 * slab0} height="12" rx="2" fill="#9aa3ad" />
          {COLS.map((x) => (
            <rect key={`c0${x}`} x={x} y={328 - 78 * cols0} width="10" height={78 * cols0} fill="#a9b1ba" />
          ))}
          {brickRows(328, 6, 13, 0.26, 0.44)}
          <rect x={260 - 148 * slab1} y="240" width={296 * slab1} height="10" rx="2" fill="#9aa3ad" />
          {COLS.map((x) => (
            <rect key={`c1${x}`} x={x} y={240 - 72 * cols1} width="10" height={72 * cols1} fill="#a9b1ba" />
          ))}
          {brickRows(240, 6, 12, 0.44, 0.6)}
          <rect x={260 - 148 * slab2} y="158" width={296 * slab2} height="10" rx="2" fill="#9aa3ad" />

          {/* plaster & paint sweep */}
          <g clipPath="url(#wall0)">
            <rect x="120" y="250" width="280" height="78" fill="#f3ece0" />
          </g>
          <g clipPath="url(#wall1)">
            <rect x="120" y="168" width="280" height="72" fill="#f3ece0" />
          </g>
          {paint0 > 0 && paint0 < 1 && <Roller x={125 + 270 * paint0} y={289} />}
          {paint1 > 0 && paint1 < 1 && <Roller x={125 + 270 * paint1} y={204} />}
          {paint1 >= 1 && (
            <g>
              <rect x="112" y="240" width="296" height="10" rx="2" fill="#1e3a5c" />
              <rect x="112" y="158" width="296" height="10" rx="2" fill="#1e3a5c" />
              <rect x="118" y="328" width="284" height="12" rx="2" fill="#8b949e" />
            </g>
          )}

          {/* roof */}
          {roof > 0 && (
            <g transform={`translate(0 ${(1 - roof) * -60})`} opacity={clamp(roof * 1.5)}>
              <path d="M96 160 260 88l164 72z" fill="#22a087" />
              <path d="M96 160 260 88l164 72" fill="none" stroke="#1b8a74" strokeWidth="6" strokeLinejoin="round" />
              {[0, 1, 2, 3].map((i) => (
                <path key={i} d={`M${130 + i * 18} ${146 - i * 8}H${390 - i * 18}`} stroke="#1b8a74" strokeWidth="1.5" opacity="0.6" />
              ))}
              <rect x="320" y="98" width="20" height="34" fill="#c46b4c" />
            </g>
          )}

          {/* windows & door */}
          {windows > 0 && (
            <g>
              {[
                [145, 272],
                [325, 272],
                [145, 186],
                [235, 186],
                [325, 186],
              ].map(([x, y], i) => (
                <g key={i} transform={`translate(${x + 25} ${y + 14}) scale(${windows}) translate(${-x - 25} ${-y - 14})`}>
                  <rect x={x} y={y} width="50" height="28" rx="3" fill="#1e3a5c" />
                  <rect x={x + 3} y={y + 3} width="44" height="22" rx="2" fill="url(#glass)" />
                  <rect x={x + 3} y={y + 3} width="44" height="22" rx="2" fill="#ffcf6e" opacity={glow * 0.55} />
                  <path d={`M${x + 25} ${y + 3}v22`} stroke="#1e3a5c" strokeWidth="2" />
                </g>
              ))}
              <g transform={`translate(260 328) scale(${windows}) translate(-260 -328)`}>
                <rect x="240" y="280" width="40" height="48" rx="3" fill="#1e3a5c" />
                <rect x="244" y="284" width="32" height="44" rx="2" fill="#b07a4f" />
                <circle cx="270" cy="306" r="2" fill="#ffd27a" />
              </g>
            </g>
          )}

          {/* landscaping */}
          {land > 0 && (
            <g>
              <Tree x={58} s={land} />
              <Tree x={470} s={land} big />
              {[150, 175, 345, 370].map((x) => (
                <ellipse key={x} cx={x} cy="340" rx={12 * land} ry={8 * land} fill="#5fae7c" />
              ))}
            </g>
          )}

          {/* crane */}
          {crane > 0 && (
            <g opacity={crane}>
              <rect x="474" y="60" width="12" height="280" fill="url(#lattice)" stroke="#d99a1b" strokeWidth="1.5" />
              <path d="M480 34 300 62M480 34 545 62" stroke="#d99a1b" strokeWidth="1.2" />
              <path d="M474 60V34h12v26" fill="#f1b32b" />
              <rect x="290" y="60" width="258" height="8" fill="#f1b32b" />
              <rect x="528" y="68" width="20" height="18" fill="#61697d" />
              <rect x="466" y="68" width="28" height="18" rx="3" fill="#1e3a5c" />
              <rect x={trolleyX - 8} y="68" width="16" height="6" fill="#61697d" />
              <path d={`M${trolleyX} 74V${hookY}`} stroke="#3b3f46" strokeWidth="1.2" />
              <g transform={`translate(${trolleyX} ${hookY})`}>
                <path d="M-14 6 0 0l14 6" stroke="#3b3f46" strokeWidth="1" fill="none" />
                <rect x="-16" y="6" width="32" height="14" fill="url(#brick)" />
              </g>
              <rect x="462" y="330" width="36" height="10" fill="#61697d" />
            </g>
          )}

          {/* worker */}
          {t < 0.86 && (
            <g transform={`translate(${walker} 340)`} opacity={1 - seg(t, 0.82, 0.86)}>
              <path d={`M0 -12l${step} 12M0 -12l${-step} 12`} stroke="#1e3a5c" strokeWidth="3" strokeLinecap="round" />
              <rect x="-4" y="-26" width="8" height="15" rx="3" fill="#f97316" />
              <circle cx="0" cy="-31" r="4.5" fill="#8a5a3b" />
              <path d="M-6 -32a6 6 0 0 1 12 0z" fill="#facc15" />
            </g>
          )}

          {/* handover badge */}
          {badge > 0 && (
            <g transform={`translate(474 240) scale(${badge})`}>
              <rect x="-74" y="-18" width="148" height="36" rx="18" fill="#fff" stroke="#d3ede5" />
              <circle cx="-52" cy="0" r="10" fill="#22a087" />
              <path d="m-56 0 3 3 6-6" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
              <text x="-36" y="5" fontSize="13" fontWeight="600" fill="#161d2b" fontFamily="DM Sans, sans-serif">
                Ready to move in
              </text>
            </g>
          )}
        </g>
      </svg>

      <div className={s.panel}>
        <div className="row-between">
          <span className={s.stage}>
            <span className={s.pulse} /> {stage.label}
          </span>
          <span className="muted small">Day {Math.round(t * 240)} of 240</span>
        </div>
        <div className={s.track}>
          <div className={s.fill} style={{ width: `${t * 100}%` }} />
          {STAGES.slice(1).map((st) => (
            <span key={st.label} className={s.tick} style={{ left: `${st.from * 100}%` }} />
          ))}
        </div>
        <div className={s.steps}>
          {STAGES.map((st) => (
            <span key={st.label} className={t >= st.from ? s.done : ""}>
              {t >= st.to ? <CheckCircle2 size={12} /> : null}
              {st.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Roller({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-4" y="-16" width="8" height="32" rx="3" fill="#22a087" />
      <path d="M4 0h10v28" stroke="#61697d" strokeWidth="2" fill="none" />
    </g>
  );
}

function Tree({ x, s: k, big }) {
  const h = big ? 70 : 54;
  return (
    <g transform={`translate(${x} 340) scale(${k}) translate(${-x} -340)`}>
      <rect x={x - 3} y={340 - h * 0.45} width="6" height={h * 0.45} fill="#8a5a3b" />
      <circle cx={x} cy={340 - h * 0.62} r={h * 0.28} fill="#4d9c6c" />
      <circle cx={x - h * 0.16} cy={340 - h * 0.5} r={h * 0.2} fill="#5fae7c" />
      <circle cx={x + h * 0.16} cy={340 - h * 0.52} r={h * 0.2} fill="#57a574" />
    </g>
  );
}
