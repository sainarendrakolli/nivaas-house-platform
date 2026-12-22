"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import s from "./auth.module.css";

export function PasswordInput({ id, value, onChange, autoComplete = "current-password", placeholder, showStrength }) {
  const [show, setShow] = useState(false);
  const score = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  const colors = ["#e5484d", "#f59e0b", "#d9a441", "#22a087"];
  return (
    <div>
      <div className={s.pw}>
        <input id={id} className="input" type={show ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {showStrength && value && (
        <div className={s.strength} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} style={i < score ? { background: colors[score - 1] } : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Turns DRF field errors into one readable line. */
export function errorText(err) {
  const d = err?.data;
  if (!d || typeof d !== "object" || d.detail) return err?.message || "Something went wrong.";
  return Object.values(d)
    .flat()
    .map((x) => (typeof x === "string" ? x : JSON.stringify(x)))
    .join(" ");
}
