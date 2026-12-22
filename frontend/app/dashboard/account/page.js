"use client";

import Link from "next/link";
import { useState } from "react";
import { KeyRound, UserRound } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { authApi } from "@/lib/api";

export default function Account() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user?.name || "", phone: user?.phone || "" });
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateProfile(form);
      toast("Saved.");
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };
  const resetLink = async () => {
    await authApi.forgot(user.email).catch(() => {});
    toast(`We've emailed a password reset link to ${user.email}.`);
  };

  return (
    <>
      <PageHeader icon={UserRound} title="Account" subtitle="Your name and phone are shared with partners you contact." />
      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <form className="card card-pad stack" onSubmit={save}>
          <div className="field"><label className="label" htmlFor="a-name">Name</label><input id="a-name" className="input" maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field"><label className="label" htmlFor="a-phone">Phone</label><input id="a-phone" className="input" inputMode="tel" maxLength={15} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="field"><span className="label">Email</span><span className="muted small">{user?.email}</span></div>
          <button className="btn btn-primary" disabled={busy} id="a-save">{busy ? "Saving…" : "Save"}</button>
        </form>
        <div className="card card-pad stack">
          <h3 className="row" style={{ gap: 8 }}><KeyRound size={18} /> Password</h3>
          <p className="muted small" style={{ margin: 0 }}>We'll email you a link to set a new password.</p>
          <button className="btn btn-outline" onClick={resetLink} id="a-reset">Email me a reset link</button>
          <p className="muted tiny" style={{ margin: 0 }}>To delete your account, email the Nivaas team from {user?.email}. <Link className="link" href="/dashboard/messages">Your messages</Link> and orders stay with partners until then.</p>
        </div>
      </div>
    </>
  );
}
