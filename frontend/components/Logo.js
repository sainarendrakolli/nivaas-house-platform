import Link from "next/link";

export default function Logo({ href = "/", size = 38 }) {
  return (
    <Link href={href} id="brand" style={{ display: "inline-flex", alignItems: "center", gap: 10 }} aria-label="Nivaas home">
      <span
        style={{
          width: size,
          height: size,
          borderRadius: 11,
          background: "linear-gradient(140deg, #2bb89b, #1b8a74)",
          display: "grid",
          placeItems: "center",
          boxShadow: "0 6px 16px rgba(34,160,135,.3)",
        }}
      >
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 11 12 3l9 8" />
          <path d="M5 9.5V20h14V9.5" />
          <path d="M10 20v-6h4v6" />
        </svg>
      </span>
      <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: size * 0.53, color: "var(--fg)", letterSpacing: "-0.02em" }}>
        Niv<span style={{ color: "var(--teal)" }}>aas</span>
      </span>
    </Link>
  );
}
