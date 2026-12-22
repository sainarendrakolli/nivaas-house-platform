"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, LogIn } from "lucide-react";
import AuthAside from "@/components/auth/AuthAside";
import { errorText, PasswordInput } from "@/components/auth/AuthFields";
import s from "@/components/auth/auth.module.css";
import Logo from "@/components/Logo";
import { homeFor, useAuth } from "@/context/AuthContext";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, ready, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const go = (u) => {
    const next = params.get("next");
    // Only follow `next` into the area this account may open.
    const ok = next && next.startsWith("/") && !next.startsWith("//") && next.startsWith(homeFor(u));
    router.replace(ok ? next : homeFor(u));
  };

  useEffect(() => {
    if (ready && user && !busy) go(user);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user]);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await login(email.trim(), password);
      go(res.user);
    } catch (err) {
      setError({ text: errorText(err), noPassword: err.data?.code === "no_password" });
      setBusy(false);
    }
  };

  return (
    <div className={s.page}>
      <div className={s.left}>
        <Link href="/" className={s.back}>
          <ArrowLeft size={16} /> Back to home
        </Link>
        <div className={s.center}>
          <form className={`${s.card} fade-up`} onSubmit={submit} noValidate>
            <Logo />
            <div>
              <h1>Log in</h1>
              <p className="muted" style={{ marginTop: 8 }}>Welcome back. Log in to continue to your dashboard.</p>
            </div>
            <div className="field">
              <label className="label" htmlFor="login-email">Email</label>
              <input id="login-email" className="input" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </div>
            <div className="field">
              <div className="row-between">
                <label className="label" htmlFor="login-password">Password</label>
                <Link href={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ""}`} className="small" style={{ color: "var(--teal-600)", fontWeight: 600 }} id="forgot-link">
                  Forgot password?
                </Link>
              </div>
              <PasswordInput id="login-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error && (
              <p className="small" style={{ color: "var(--rose)" }} id="login-error">
                {error.text}{" "}
                {error.noPassword && <Link href={`/forgot-password?email=${encodeURIComponent(email)}`} style={{ textDecoration: "underline" }}>Set a password</Link>}
              </p>
            )}
            <button className="btn btn-primary btn-lg btn-block" disabled={busy || !email || !password} id="login-submit">
              {busy ? <span className="spinner" /> : <><LogIn size={18} /> Log in</>}
            </button>
            <p className={s.switch}>
              New to Nivaas? <Link href="/register" id="to-register">Create an account</Link>
            </p>
          </form>
        </div>
      </div>
      <AuthAside />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
