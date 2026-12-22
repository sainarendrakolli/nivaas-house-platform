"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, MailCheck, Send } from "lucide-react";
import AuthAside from "@/components/auth/AuthAside";
import { errorText } from "@/components/auth/AuthFields";
import s from "@/components/auth/auth.module.css";
import Logo from "@/components/Logo";
import { authApi } from "@/lib/api";

function Forgot() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") || "");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await authApi.forgot(email.trim());
      setSent(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={s.page}>
      <div className={s.left}>
        <Link href="/login" className={s.back}>
          <ArrowLeft size={16} /> Back to log in
        </Link>
        <div className={s.center}>
          {sent ? (
            <div className={`${s.card} fade-up`} id="forgot-sent">
              <span className={s.sent}><MailCheck size={30} /></span>
              <h1>Check your email</h1>
              <p className="muted">If an account exists for <strong style={{ color: "var(--fg)" }}>{email}</strong>, we've sent a link to choose a new password. It works for 3 days.</p>
              <Link href="/login" className="btn btn-outline btn-block">Back to log in</Link>
            </div>
          ) : (
            <form className={`${s.card} fade-up`} onSubmit={submit} noValidate>
              <Logo />
              <div>
                <h1>Forgot your password?</h1>
                <p className="muted" style={{ marginTop: 8 }}>Enter your email and we'll send you a link to set a new one.</p>
              </div>
              <div className="field">
                <label className="label" htmlFor="forgot-email">Email</label>
                <input id="forgot-email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
              </div>
              {error && <p className="small" style={{ color: "var(--rose)" }}>{error}</p>}
              <button className="btn btn-primary btn-lg btn-block" disabled={busy || !/\S+@\S+\.\S+/.test(email)} id="forgot-submit">
                {busy ? <span className="spinner" /> : <><Send size={17} /> Send reset link</>}
              </button>
            </form>
          )}
        </div>
      </div>
      <AuthAside />
    </div>
  );
}

export default function ForgotPage() {
  return (
    <Suspense>
      <Forgot />
    </Suspense>
  );
}
