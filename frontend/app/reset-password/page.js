"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, KeyRound } from "lucide-react";
import AuthAside from "@/components/auth/AuthAside";
import { errorText, PasswordInput } from "@/components/auth/AuthFields";
import s from "@/components/auth/auth.module.css";
import Logo from "@/components/Logo";
import { useToast } from "@/components/ui/Toast";
import { homeFor, useAuth } from "@/context/AuthContext";

function Reset() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { resetPassword } = useAuth();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const uid = params.get("uid");
  const token = params.get("token");

  const submit = async (e) => {
    e.preventDefault();
    if (pw !== confirm) return setError("Passwords don't match.");
    setBusy(true);
    setError("");
    try {
      const res = await resetPassword(uid, token, pw);
      toast("Password updated. You're logged in.");
      router.replace(homeFor(res.user));
    } catch (err) {
      setError(errorText(err));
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
          <form className={`${s.card} fade-up`} onSubmit={submit} noValidate>
            <Logo />
            <div>
              <h1>{params.get("invite") ? "Set your password to join the team" : "Choose a new password"}</h1>
              <p className="muted" style={{ marginTop: 8 }}>At least 8 characters. Avoid common words or only numbers.</p>
            </div>
            {!uid || !token ? (
              <p className="small" style={{ color: "var(--rose)" }}>This link is incomplete. <Link href="/forgot-password" style={{ textDecoration: "underline" }}>Request a new one</Link>.</p>
            ) : (
              <>
                <div className="field">
                  <label className="label" htmlFor="reset-password">New password</label>
                  <PasswordInput id="reset-password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" showStrength />
                </div>
                <div className="field">
                  <label className="label" htmlFor="reset-confirm">Confirm new password</label>
                  <PasswordInput id="reset-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
                </div>
                {error && (
                  <p className="small" style={{ color: "var(--rose)" }}>
                    {error} {/expired|invalid/i.test(error) && <Link href="/forgot-password" style={{ textDecoration: "underline" }}>Get a new link</Link>}
                  </p>
                )}
                <button className="btn btn-primary btn-lg btn-block" disabled={busy || pw.length < 8 || !confirm} id="reset-submit">
                  {busy ? <span className="spinner" /> : <><KeyRound size={17} /> Save password and log in</>}
                </button>
              </>
            )}
          </form>
        </div>
      </div>
      <AuthAside />
    </div>
  );
}

export default function ResetPage() {
  return (
    <Suspense>
      <Reset />
    </Suspense>
  );
}
