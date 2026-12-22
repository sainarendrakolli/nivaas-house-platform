"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, UserPlus } from "lucide-react";
import AuthAside from "@/components/auth/AuthAside";
import { errorText, PasswordInput } from "@/components/auth/AuthFields";
import s from "@/components/auth/auth.module.css";
import Logo from "@/components/Logo";
import { useToast } from "@/components/ui/Toast";
import { homeFor, useAuth } from "@/context/AuthContext";
import { ACCOUNT_TYPES, BUSINESS_LABEL, SHOP_CATEGORIES, TRADES } from "@/lib/accountTypes";
import { providersApi } from "@/lib/api";
import { LOCALITIES } from "@/lib/data/localities";

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { user, ready, register } = useAuth();
  const initialType = ACCOUNT_TYPES.some((t) => t.value === params.get("type")) ? params.get("type") : "customer";
  const [f, setF] = useState({ account_type: initialType, category: "", name: "", business_name: "", email: "", phone: "", locality: "gachibowli", password: "", confirm: "" });
  const [cats, setCats] = useState({ shop: SHOP_CATEGORIES, worker: TRADES });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user && !busy) router.replace(homeFor(user));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user]);

  useEffect(() => {
    Promise.all([providersApi.categories("shop"), providersApi.categories("worker")])
      .then(([shop, worker]) => setCats({ shop: shop.filter((c) => c.parent), worker: worker.filter((c) => c.parent) }))
      .catch(() => {});
  }, []);

  const type = ACCOUNT_TYPES.find((t) => t.value === f.account_type);
  const subList = f.account_type === "shop" ? cats.shop : f.account_type === "worker" ? cats.worker : null;
  const partner = f.account_type !== "customer";
  const needsBusiness = partner && f.account_type !== "worker";

  useEffect(() => {
    if (subList && !subList.some((c) => c.code === f.category)) setF((x) => ({ ...x, category: subList[0]?.code || "" }));
  }, [subList, f.category]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const problems = useMemo(() => {
    const p = [];
    if (!f.name.trim()) p.push("name");
    if (needsBusiness && !f.business_name.trim()) p.push("business");
    if (!/\S+@\S+\.\S+/.test(f.email)) p.push("email");
    if (f.password.length < 8) p.push("password");
    if (f.password !== f.confirm) p.push("confirm");
    return p;
  }, [f, needsBusiness]);

  const submit = async (e) => {
    e.preventDefault();
    if (problems.includes("confirm")) return setError("Passwords don't match.");
    setError("");
    setBusy(true);
    try {
      const body = { name: f.name.trim(), email: f.email.trim(), password: f.password, phone: f.phone.trim(), account_type: f.account_type };
      if (partner) Object.assign(body, { business_name: needsBusiness ? f.business_name.trim() : f.name.trim(), category: f.category, locality: f.locality });
      const res = await register(body);
      toast(`Welcome to Nivaas! We've sent a welcome email to ${res.user.email}.`);
      router.replace(homeFor(res.user));
    } catch (err) {
      setError(errorText(err));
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
          <form className={`${s.card} fade-up`} style={{ maxWidth: 480 }} onSubmit={submit} noValidate>
            <Logo />
            <div>
              <h1>Create your account</h1>
              <p className="muted" style={{ marginTop: 8 }}>Tell us why you're here and we'll open the right workspace for you.</p>
            </div>

            <div className="field">
              <label className="label" htmlFor="reg-type">I'm registering as</label>
              <select id="reg-type" className="select" value={f.account_type} onChange={set("account_type")}>
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              {type && (
                <div className={s.typeHint}>
                  <type.icon size={16} /> {type.hint}
                </div>
              )}
            </div>

            {subList && (
              <div className="field">
                <label className="label" htmlFor="reg-category">{f.account_type === "shop" ? "Shop type" : "Trade"}</label>
                <select id="reg-category" className="select" value={f.category} onChange={set("category")}>
                  {subList.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}

            {needsBusiness && (
              <div className="field">
                <label className="label" htmlFor="reg-business">{BUSINESS_LABEL[f.account_type]}</label>
                <input id="reg-business" className="input" value={f.business_name} onChange={set("business_name")} maxLength={120} />
              </div>
            )}

            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label className="label" htmlFor="reg-name">{needsBusiness ? "Your name" : "Full name"}</label>
                <input id="reg-name" className="input" autoComplete="name" value={f.name} onChange={set("name")} maxLength={120} />
              </div>
              <div className="field">
                <label className="label" htmlFor="reg-phone">Phone {partner ? "" : "(optional)"}</label>
                <input id="reg-phone" className="input" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} maxLength={15} placeholder="+91" />
              </div>
            </div>

            {partner && (
              <div className="field">
                <label className="label" htmlFor="reg-locality">Where are you based?</label>
                <select id="reg-locality" className="select" value={f.locality} onChange={set("locality")}>
                  {LOCALITIES.map((l) => (
                    <option key={l.slug} value={l.slug}>{l.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="field">
              <label className="label" htmlFor="reg-email">Email</label>
              <input id="reg-email" className="input" type="email" autoComplete="email" value={f.email} onChange={set("email")} placeholder="you@example.com" />
            </div>
            <div className="field">
              <label className="label" htmlFor="reg-password">Password</label>
              <PasswordInput id="reg-password" value={f.password} onChange={set("password")} autoComplete="new-password" placeholder="At least 8 characters" showStrength />
            </div>
            <div className="field">
              <label className="label" htmlFor="reg-confirm">Confirm password</label>
              <PasswordInput id="reg-confirm" value={f.confirm} onChange={set("confirm")} autoComplete="new-password" />
              {f.confirm && f.confirm !== f.password && <span className="hint" style={{ color: "var(--rose)" }}>Passwords don't match</span>}
            </div>

            {error && <p className="small" style={{ color: "var(--rose)" }} id="register-error">{error}</p>}
            <button className="btn btn-primary btn-lg btn-block" disabled={busy || problems.length > 0} id="register-submit">
              {busy ? <span className="spinner" /> : <><UserPlus size={18} /> Create account</>}
            </button>
            <p className={s.switch}>
              Already have an account? <Link href="/login" id="to-login">Log in</Link>
            </p>
          </form>
        </div>
      </div>
      <AuthAside />
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
