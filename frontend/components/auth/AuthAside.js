import { CheckCircle2 } from "lucide-react";
import s from "./auth.module.css";

export default function AuthAside() {
  return (
    <aside className={s.right}>
      <div className={s.grid} />
      <svg className={s.houses} viewBox="0 0 400 220" aria-hidden="true">
        <g fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="2" strokeLinejoin="round">
          <path d="M20 200V120l60-48 60 48v80" />
          <path d="M60 200v-40h40v40" />
          <path d="M150 200V70l70-50 70 50v130" strokeWidth="2.5" />
          <path d="M180 100h28v26h-28zM232 100h28v26h-28zM180 146h28v26h-28zM232 146h28v26h-28z" />
          <path d="M300 200v-90l50-38 50 38v90" />
          <path d="M335 200v-34h30v34" />
          <path d="M0 200h400" stroke="rgba(255,255,255,.5)" />
        </g>
      </svg>
      <h2>Everything for your home, in one place.</h2>
      <ul>
        {["Budget at today's local prices", "Verified developers, workers and shops", "Walk through homes room by room"].map((t) => (
          <li key={t}>
            <CheckCircle2 size={18} /> {t}
          </li>
        ))}
      </ul>
    </aside>
  );
}
