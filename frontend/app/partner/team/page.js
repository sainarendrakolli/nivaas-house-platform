"use client";

import { useEffect, useState } from "react";
import { Trash2, UserPlus, UsersRound } from "lucide-react";
import { Avatar, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { providersApi } from "@/lib/api";
import { fmtDate } from "@/lib/format";

export default function Team() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", role: "staff" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    providersApi.team().then(setData).catch(() => setData({ is_owner: false, members: [] }));
  }, []);

  const invite = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await providersApi.invite(form);
      setData((d) => ({ ...d, members: r.members }));
      toast(`Invite emailed to ${form.email}. They set a password from the link.`);
      setForm({ name: "", email: "", role: "staff" });
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (m) => {
    try {
      await providersApi.removeMember(m.id);
      setData((d) => ({ ...d, members: d.members.filter((x) => x.id !== m.id) }));
      toast(`${m.name || m.email} removed.`);
    } catch (err) {
      toast(err.message);
    }
  };

  if (!data) return <div className="skeleton" style={{ height: 240 }} />;
  return (
    <>
      <PageHeader icon={UsersRound} title="Team" subtitle="People who can manage this profile, listings, inbox and orders with their own login." />
      <div className="grid" style={{ gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 20, alignItems: "start" }}>
        <section className="card card-pad stack" style={{ gap: 0 }}>
          {data.members.map((m) => (
            <div key={m.email} className="row" style={{ gap: 12, padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
              <Avatar name={m.name || m.email} size={40} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong className="small">{m.name || m.email.split("@")[0]}</strong>
                <div className="muted tiny">{m.email} · since {fmtDate(m.joined)}{!m.active ? " · invite pending" : ""}</div>
              </div>
              <span className={`badge ${m.role === "owner" ? "badge-navy" : ""}`}>{m.role === "owner" ? "Owner" : m.role === "manager" ? "Manager" : "Staff"}</span>
              {data.is_owner && m.id && <button className="icon-btn" onClick={() => remove(m)} aria-label={`Remove ${m.email}`}><Trash2 size={15} /></button>}
            </div>
          ))}
        </section>
        {data.is_owner ? (
          <form className="card card-pad stack" onSubmit={invite}>
            <h3 className="row" style={{ gap: 8 }}><UserPlus size={18} /> Add a person</h3>
            <div className="field"><label className="label" htmlFor="t-name">Name</label><input id="t-name" className="input" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label className="label" htmlFor="t-email">Email</label><input id="t-email" type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /><span className="hint">Must not already have a Nivaas account.</span></div>
            <div className="field">
              <label className="label" htmlFor="t-role">Role</label>
              <select id="t-role" className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="staff">Staff</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <button className="btn btn-primary" disabled={busy} id="t-invite">{busy ? "Sending…" : "Send invite"}</button>
          </form>
        ) : (
          <p className="card card-pad muted small">Only the account owner can add or remove people.</p>
        )}
      </div>
    </>
  );
}
