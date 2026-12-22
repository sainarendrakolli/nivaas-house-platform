// Draws a room in one-point perspective at 1600 × 900. Used when a tour scene has no panorama photo.
const VP = { x: 800, y: 390 };
const B = { l: 420, r: 1180, t: 170, b: 610 };

function wallPt(side, u, v) {
  const x = side === "l" ? B.l * u : 1600 - (1600 - B.r) * u;
  const top = B.t * u;
  const bottom = 900 - (900 - B.b) * u;
  return [x, top + (bottom - top) * v];
}
const quad = (side, u1, u2, v1, v2) =>
  [wallPt(side, u1, v1), wallPt(side, u2, v1), wallPt(side, u2, v2), wallPt(side, u1, v2)].map((p) => p.join(",")).join(" ");

const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
};

function Shell({ p, floor = "planks", backFill }) {
  const lines = [];
  if (floor === "planks")
    for (let i = 0; i <= 12; i++) {
      const xb = B.l + (i * (B.r - B.l)) / 12;
      lines.push(<line key={i} x1={xb} y1={B.b} x2={VP.x + (xb - VP.x) * ((900 - VP.y) / (B.b - VP.y))} y2="900" stroke={shade(p.floor, -0.08)} strokeWidth="2" />);
    }
  if (floor === "tiles") {
    for (let i = 0; i <= 8; i++) {
      const xb = B.l + (i * (B.r - B.l)) / 8;
      lines.push(<line key={`v${i}`} x1={xb} y1={B.b} x2={VP.x + (xb - VP.x) * ((900 - VP.y) / (B.b - VP.y))} y2="900" stroke="#c9ccd1" strokeWidth="2" />);
    }
    [640, 690, 760, 860].forEach((y) => {
      const k = (y - VP.y) / (B.b - VP.y);
      lines.push(<line key={`h${y}`} x1={VP.x + (B.l - VP.x) * k} y1={y} x2={VP.x + (B.r - VP.x) * k} y2={y} stroke="#c9ccd1" strokeWidth="2" />);
    });
  }
  return (
    <g>
      <polygon points={`0,0 1600,0 ${B.r},${B.t} ${B.l},${B.t}`} fill={shade(p.wall, 0.04)} />
      <polygon points={`0,0 ${B.l},${B.t} ${B.l},${B.b} 0,900`} fill={shade(p.wall, -0.06)} />
      <polygon points={`1600,0 ${B.r},${B.t} ${B.r},${B.b} 1600,900`} fill={shade(p.wall, -0.03)} />
      <rect x={B.l} y={B.t} width={B.r - B.l} height={B.b - B.t} fill={backFill || p.wall} />
      <polygon points={`0,900 ${B.l},${B.b} ${B.r},${B.b} 1600,900`} fill={floor === "tiles" ? "#e7e9ec" : p.floor} />
      {lines}
      <rect x={B.l} y={B.b - 10} width={B.r - B.l} height="10" fill={shade(p.wall, -0.15)} />
      <ellipse cx="800" cy="70" rx="90" ry="16" fill="#fff" opacity="0.9" />
      <ellipse cx="800" cy="70" rx="150" ry="40" fill="#fff6dc" opacity="0.35" />
    </g>
  );
}

function Window({ side = "l", curtains, p }) {
  return (
    <g>
      <polygon points={quad(side, 0.3, 0.75, 0.22, 0.6)} fill="#bfe0ec" stroke="#fff" strokeWidth="10" />
      <polygon points={quad(side, 0.3, 0.75, 0.22, 0.6)} fill="#fff" opacity="0.25" />
      {curtains && (
        <>
          <polygon points={quad(side, 0.24, 0.33, 0.18, 0.72)} fill={p.fabric} opacity="0.85" />
          <polygon points={quad(side, 0.72, 0.8, 0.18, 0.72)} fill={p.fabric} opacity="0.85" />
        </>
      )}
    </g>
  );
}

function Plant({ x, y = 610, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-28 0h56l-8-60h-40z" fill="#c76b4a" />
      {[-40, -15, 10, 35].map((a, i) => (
        <ellipse key={i} cx={a * 0.6} cy={-100 - (i % 2) * 30} rx="18" ry="48" fill={i % 2 ? "#4d9c6c" : "#5fae7c"} transform={`rotate(${a} ${a * 0.6} -70)`} />
      ))}
    </g>
  );
}

function Living({ p }) {
  return (
    <g>
      <Window side="l" curtains p={p} />
      <polygon points={quad("r", 0.25, 0.7, 0.35, 0.62)} fill="#1f2937" />
      <polygon points={quad("r", 0.2, 0.75, 0.66, 0.78)} fill={p.wood} />
      <rect x="660" y="250" width="280" height="160" rx="6" fill="#fff" />
      <rect x="676" y="266" width="248" height="128" fill={p.accent} opacity="0.85" />
      <path d="M676 380 L760 310 L820 350 L880 300 L924 340 V394 H676Z" fill={p.fabric} opacity="0.8" />
      <ellipse cx="800" cy="740" rx="380" ry="95" fill={p.fabric} opacity="0.18" />
      <rect x="560" y="455" width="480" height="100" rx="26" fill={shade(p.fabric, -0.05)} />
      <rect x="530" y="530" width="540" height="72" rx="18" fill={p.fabric} />
      <rect x="520" y="490" width="60" height="112" rx="20" fill={shade(p.fabric, -0.08)} />
      <rect x="1020" y="490" width="60" height="112" rx="20" fill={shade(p.fabric, -0.08)} />
      <rect x="610" y="480" width="110" height="70" rx="16" fill="#fff" opacity="0.85" />
      <rect x="880" y="480" width="110" height="70" rx="16" fill={p.accent} opacity="0.7" />
      <rect x="640" y="660" width="320" height="26" rx="8" fill={p.wood} />
      <rect x="660" y="686" width="14" height="44" fill={shade(p.wood, -0.15)} />
      <rect x="926" y="686" width="14" height="44" fill={shade(p.wood, -0.15)} />
      <Plant x={1130} />
      <g>
        <rect x="465" y="300" width="6" height="310" fill="#3b3f46" />
        <path d="M430 300h76l-16-60h-44z" fill="#f4e4c1" />
      </g>
    </g>
  );
}

function Kitchen({ p }) {
  return (
    <g>
      <rect x="880" y="230" width="170" height="170" fill="#bfe0ec" stroke="#fff" strokeWidth="10" />
      {[440, 560, 680].map((x) => (
        <rect key={x} x={x} y="200" width="110" height="140" rx="4" fill={p.wood} stroke={shade(p.wood, -0.15)} strokeWidth="3" />
      ))}
      <rect x="1080" y="200" width="90" height="140" rx="4" fill={p.wood} stroke={shade(p.wood, -0.15)} strokeWidth="3" />
      <rect x="430" y="340" width="740" height="115" fill={shade(p.wall, -0.04)} />
      {Array.from({ length: 10 }, (_, i) => (
        <line key={i} x1={430 + i * 74} y1="340" x2={430 + i * 74} y2="455" stroke="#fff" strokeWidth="2" />
      ))}
      <rect x="410" y="455" width="780" height="22" fill="#e5e1d8" />
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={425 + i * 126} y="482" width="116" height="122" rx="4" fill={p.accent} stroke={shade(p.accent, 0.15)} strokeWidth="3" />
      ))}
      <rect x="560" y="440" width="140" height="15" rx="3" fill="#2b2f36" />
      <circle cx="600" cy="447" r="6" fill="#ef4444" opacity="0.7" />
      <circle cx="660" cy="447" r="6" fill="#ef4444" opacity="0.4" />
      <rect x="900" y="445" width="130" height="12" rx="4" fill="#9aa3ad" />
      <path d="M965 445v-40h26" stroke="#9aa3ad" strokeWidth="6" fill="none" />
      <polygon points={quad("r", 0.2, 0.55, 0.12, 1)} fill="#d7dce2" stroke="#b9c0c8" strokeWidth="3" />
      {[620, 980].map((x) => (
        <g key={x}>
          <line x1={x} y1="0" x2={x} y2="120" stroke="#3b3f46" strokeWidth="2" />
          <path d={`M${x - 30} 150 Q${x} 100 ${x + 30} 150Z`} fill={p.fabric} />
        </g>
      ))}
    </g>
  );
}

function Bedroom({ p }) {
  return (
    <g>
      <Window side="l" curtains p={p} />
      <polygon points={quad("r", 0.15, 0.6, 0.08, 1)} fill={p.wood} />
      <line x1={wallPt("r", 0.375, 0)[0]} y1={wallPt("r", 0.375, 0.08)[1]} x2={wallPt("r", 0.375, 1)[0]} y2={wallPt("r", 0.375, 1)[1]} stroke={shade(p.wood, -0.2)} strokeWidth="4" />
      <rect x="690" y="220" width="220" height="140" rx="6" fill="#fff" />
      <circle cx="800" cy="290" r="48" fill={p.fabric} opacity="0.6" />
      <ellipse cx="800" cy="760" rx="420" ry="100" fill={p.accent} opacity="0.12" />
      <rect x="580" y="390" width="440" height="140" rx="20" fill={p.accent} />
      <rect x="540" y="500" width="520" height="110" rx="14" fill="#fff" />
      <rect x="540" y="560" width="520" height="50" rx="10" fill={p.fabric} />
      <rect x="610" y="470" width="150" height="56" rx="18" fill="#f4f1ea" />
      <rect x="840" y="470" width="150" height="56" rx="18" fill="#f4f1ea" />
      {[460, 1060].map((x) => (
        <g key={x}>
          <rect x={x} y="520" width="80" height="90" rx="6" fill={p.wood} />
          <rect x={x + 34} y="470" width="12" height="50" fill="#9aa3ad" />
          <path d={`M${x + 12} 470h56l-12-40h-32z`} fill="#f4e4c1" />
        </g>
      ))}
    </g>
  );
}

function Bathroom({ p }) {
  const tiles = [];
  for (let x = B.l; x <= B.r; x += 60) tiles.push(<line key={`x${x}`} x1={x} y1={B.t} x2={x} y2={B.b} stroke="#fff" strokeWidth="3" />);
  for (let y = B.t; y <= B.b; y += 60) tiles.push(<line key={`y${y}`} x1={B.l} y1={y} x2={B.r} y2={y} stroke="#fff" strokeWidth="3" />);
  return (
    <g>
      <rect x={B.l} y={B.t} width={B.r - B.l} height={B.b - B.t} fill="#dfe9ee" />
      {tiles}
      <rect x="520" y="240" width="220" height="190" rx="12" fill="#c8dde6" stroke="#fff" strokeWidth="8" />
      <rect x="480" y="470" width="300" height="140" rx="6" fill={p.wood} />
      <ellipse cx="630" cy="470" rx="90" ry="18" fill="#fff" stroke="#d1d5db" strokeWidth="4" />
      <path d="M630 452v-30h24" stroke="#9aa3ad" strokeWidth="6" fill="none" />
      <rect x="860" y="220" width="290" height="390" fill="#e8f4f8" opacity="0.6" stroke="#9aa3ad" strokeWidth="4" />
      <path d="M1100 220v40h-40" stroke="#9aa3ad" strokeWidth="8" fill="none" />
      <ellipse cx="1060" cy="270" rx="26" ry="8" fill="#9aa3ad" />
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1={1040 + i * 6} y1="290" x2={1030 + i * 8} y2={380 + (i % 3) * 30} stroke="#9fc7d6" strokeWidth="2" opacity="0.7" />
      ))}
      <polygon points={quad("r", 0.6, 0.85, 0.75, 1)} fill="#fff" stroke="#d1d5db" strokeWidth="3" />
      <rect x="440" y="520" width="20" height="90" fill={p.fabric} opacity="0.8" />
    </g>
  );
}

function Balcony({ p }) {
  const skyline = [
    [430, 380, 60],
    [500, 320, 50],
    [560, 400, 70],
    [640, 300, 45],
    [700, 360, 80],
    [790, 280, 55],
    [860, 350, 70],
    [940, 310, 50],
    [1000, 390, 90],
    [1100, 330, 70],
  ];
  return (
    <g>
      <rect x={B.l} y={B.t} width={B.r - B.l} height={B.b - B.t} fill="url(#balcSky)" />
      {skyline.map(([x, y, w], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={B.b - y} fill={i % 2 ? "#9fb6c9" : "#b4c6d6"} />
          {Array.from({ length: Math.floor((B.b - y) / 30) }, (_, j) => (
            <rect key={j} x={x + 8} y={y + 10 + j * 30} width={w - 16} height="8" fill="#fff" opacity="0.4" />
          ))}
        </g>
      ))}
      <rect x={B.l} y="455" width={B.r - B.l} height="10" fill="#3b3f46" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={B.l + 10 + i * 29} y="465" width="5" height="145" fill="#3b3f46" />
      ))}
      <Plant x={470} s={0.9} />
      <Plant x={1130} s={1.1} />
      {[640, 900].map((x) => (
        <g key={x}>
          <rect x={x} y="560" width="90" height="14" rx="5" fill={p.wood} />
          <rect x={x} y="500" width="14" height="110" fill={p.wood} />
          <rect x={x + 76} y="574" width="14" height="36" fill={p.wood} />
          <rect x={x + 6} y="540" width="78" height="22" rx="8" fill={p.fabric} />
        </g>
      ))}
      <ellipse cx="800" cy="640" rx="40" ry="10" fill={shade(p.wood, -0.2)} />
      <rect x="796" y="580" width="8" height="60" fill={shade(p.wood, -0.2)} />
      <ellipse cx="800" cy="580" rx="46" ry="12" fill={p.wood} />
    </g>
  );
}

const ROOMS = { living: Living, kitchen: Kitchen, bedroom: Bedroom, bathroom: Bathroom, balcony: Balcony };

export default function RoomScene({ type, palette }) {
  const Room = ROOMS[type] || Living;
  const floor = type === "bathroom" || type === "kitchen" ? "tiles" : "planks";
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
      <defs>
        <linearGradient id="balcSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe3f2" />
          <stop offset="1" stopColor="#fff4e2" />
        </linearGradient>
      </defs>
      <Shell p={palette} floor={floor} />
      <Room p={palette} />
    </svg>
  );
}
