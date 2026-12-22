// Generated illustrations stand in for listing photos until partners upload real ones.
import { rng } from "@/lib/format";

const SKIES = [
  ["#cdeee5", "#f7fbf9"],
  ["#d9e6f5", "#f8fafc"],
  ["#fde7cf", "#fff8f0"],
  ["#e7e0f7", "#faf8ff"],
  ["#ffd9c2", "#fff3e9"],
];
const WALLS = ["#f3ece0", "#e9eef2", "#f6e7d8", "#e8efe6", "#efe6f2"];
const ACCENTS = ["#22a087", "#1e3a5c", "#c76b4a", "#6e56cf", "#2b4f78", "#b07a4f"];

export default function PropertyArt({ kind = "Apartment", seed = "x", height = 200, floors, className, style }) {
  const r = rng(seed);
  const sky = SKIES[Math.floor(r() * SKIES.length)];
  const wall = WALLS[Math.floor(r() * WALLS.length)];
  const accent = ACCENTS[Math.floor(r() * ACCENTS.length)];
  const id = `g${String(seed).replace(/[^a-z0-9]/gi, "")}`;
  const sunX = 60 + r() * 280;

  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={className} style={{ width: "100%", height, display: "block", ...style }} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill={`url(#${id}s)`} />
      <circle cx={sunX} cy="58" r="22" fill="#ffd27a" opacity="0.8" />
      <path d={`M0 190 Q100 ${165 + r() * 15} 200 185 T400 180 V240 H0Z`} fill="#d7e8cf" />
      {kind === "Land" || kind === "Residential" || kind === "Commercial" || kind === "Agricultural" ? (
        <Land r={r} accent={accent} kind={kind} />
      ) : kind === "Apartment" ? (
        <Apartment r={r} wall={wall} accent={accent} floors={floors} />
      ) : (
        <House r={r} wall={wall} accent={accent} villa={kind === "Villa"} />
      )}
      <rect y="226" width="400" height="14" fill="#c9dcc0" />
    </svg>
  );
}

function Tree({ x, y = 226, s = 1, c = "#5fae7c" }) {
  return (
    <g>
      <rect x={x - 2.5 * s} y={y - 20 * s} width={5 * s} height={20 * s} fill="#8a5a3b" />
      <circle cx={x} cy={y - 30 * s} r={14 * s} fill={c} />
      <circle cx={x - 8 * s} cy={y - 22 * s} r={9 * s} fill="#4d9c6c" />
    </g>
  );
}

function Apartment({ r, wall, accent, floors }) {
  const towers = 1 + Math.floor(r() * 2);
  const out = [];
  for (let t = 0; t < towers; t++) {
    const w = 90 + r() * 30;
    const fl = Math.min(floors || 8 + Math.floor(r() * 8), 14);
    const fh = 150 / 14;
    const h = fl * fh + 20;
    const x = towers === 1 ? 200 - w / 2 : 95 + t * 120;
    const y = 226 - h;
    out.push(
      <g key={t}>
        <rect x={x} y={y} width={w} height={h} fill={wall} stroke="#c9c2b4" />
        <rect x={x - 4} y={y - 6} width={w + 8} height="8" fill={accent} />
        {Array.from({ length: fl }, (_, f) =>
          [0, 1, 2, 3].map((c) => (
            <rect key={`${f}${c}`} x={x + 10 + c * ((w - 20) / 4)} y={y + 10 + f * fh} width={(w - 20) / 4 - 6} height={fh - 4} rx="1" fill={r() > 0.75 ? "#ffd789" : "#a9cfdd"} />
          ))
        )}
        <rect x={x + w / 2 - 10} y={226 - 18} width="20" height="18" fill={accent} />
      </g>
    );
  }
  return (
    <g>
      {out}
      <Tree x={40} s={1.1} />
      <Tree x={360} s={0.9} c="#57a574" />
    </g>
  );
}

function House({ r, wall, accent, villa }) {
  const w = villa ? 210 : 170;
  const x = 200 - w / 2;
  const levels = villa ? 2 : 1 + Math.floor(r() * 2);
  const lh = 48;
  const top = 226 - levels * lh;
  return (
    <g>
      <rect x={x} y={top} width={w} height={levels * lh} fill={wall} stroke="#c9c2b4" />
      {villa ? <rect x={x - 10} y={top - 10} width={w + 20} height="12" fill={accent} /> : <path d={`M${x - 14} ${top} L200 ${top - 52} L${x + w + 14} ${top}Z`} fill={accent} />}
      {Array.from({ length: levels }, (_, l) => (
        <g key={l}>
          <rect x={x + 18} y={top + 12 + l * lh} width="40" height="24" fill="#a9cfdd" stroke="#1e3a5c" strokeWidth="2" />
          <rect x={x + w - 58} y={top + 12 + l * lh} width="40" height="24" fill={r() > 0.5 ? "#ffd789" : "#a9cfdd"} stroke="#1e3a5c" strokeWidth="2" />
          {l < levels - 1 && <rect x={x} y={top + (l + 1) * lh - 3} width={w} height="5" fill="#1e3a5c" opacity="0.8" />}
        </g>
      ))}
      <rect x="186" y="190" width="28" height="36" fill="#b07a4f" stroke="#1e3a5c" strokeWidth="2" />
      <Tree x={x - 30} s={1.1} />
      <Tree x={x + w + 34} s={0.95} c="#57a574" />
      <path d="M190 226h20l14 14h-48z" fill="#efe9dc" />
    </g>
  );
}

function Land({ r, accent, kind }) {
  const crop = kind === "Agricultural";
  return (
    <g>
      <path d="M40 226 L90 170 H320 L370 226Z" fill={crop ? "#bcd59a" : "#e6d7b8"} />
      {crop
        ? Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${70 + i * 40} 226 L${105 + i * 31} 170`} stroke="#9fbf78" strokeWidth="3" />)
        : null}
      <path d="M40 226 L90 170 H320 L370 226Z" fill="none" stroke={accent} strokeWidth="2.5" strokeDasharray="8 6" />
      {[
        [90, 170],
        [320, 170],
        [40, 226],
        [370, 226],
      ].map(([x, y], i) => (
        <rect key={i} x={x - 3} y={y - 14} width="6" height="14" fill={accent} />
      ))}
      <g transform="translate(205 160)">
        <rect x="-1.5" y="0" width="3" height="40" fill="#61697d" />
        <rect x="0" y="0" width="46" height="22" rx="2" fill="#fff" stroke={accent} />
        <text x="23" y="15" textAnchor="middle" fontSize="10" fontWeight="700" fill={accent} fontFamily="sans-serif">
          {kind === "Commercial" ? "SALE" : "PLOT"}
        </text>
      </g>
      <Tree x={30} s={0.9} />
      <Tree x={372} s={1.1} c="#57a574" />
      {r() > 0.5 && <Tree x={350} s={0.7} />}
    </g>
  );
}
