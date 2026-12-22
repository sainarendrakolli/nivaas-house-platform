"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, ClipboardList, MapPin, Phone, Plus, Send, Trash2, Users, X } from "lucide-react";
import { EnquiryModal } from "@/components/dash/Modals";
import { Empty, Modal, PageHeader, Stars } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { requirementsApi } from "@/lib/api";
import { TRADES } from "@/lib/data/catalog";
import { LOCALITIES } from "@/lib/data/localities";
import { inr } from "@/lib/format";
import { locName } from "@/lib/hooks";
import { useProviders } from "@/lib/providers";

const TONE = { sent: "badge-amber", shortlisted: "", declined: "badge-rose" };

function Proposals({ req }) {
  const toast = useToast();
  const [items, setItems] = useState(null);
  useEffect(() => {
    requirementsApi.proposals(req.id).then(setItems).catch(() => setItems([]));
  }, [req.id]);
  const set = async (p, status) => {
    try {
      const r = await requirementsApi.setProposal(p.id, status);
      setItems((l) => l.map((x) => (x.id === p.id ? r : x)));
      toast(status === "shortlisted" ? `${p.provider.name} shortlisted and notified.` : `Proposal from ${p.provider.name} declined.`);
    } catch (e) {
      toast(e.message);
    }
  };
  if (!items) return <div className="skeleton" style={{ height: 80 }} />;
  if (!items.length) return <p className="muted small">No proposals yet. Matching partners see this under Opportunities.</p>;
  return (
    <div className="grid grid-3">
      {items.map((p) => (
        <div key={p.id} className="card stack" style={{ padding: 14, gap: 6, background: "var(--bg)" }}>
          <div className="row-between"><strong className="small">{p.provider.name}</strong><span className={`badge ${TONE[p.status]}`}>{p.status_label}</span></div>
          <span className="muted tiny">{[p.quote && inr(p.quote), p.timeline, p.years ? `${p.years} yrs` : ""].filter(Boolean).join(" · ")}</span>
          {+p.rating > 0 && <Stars value={+p.rating} />}
          <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{p.message}</p>
          {p.provider.phone && <a className="row tiny link" style={{ gap: 4 }} href={`tel:${p.provider.phone}`}><Phone size={12} /> {p.provider.phone}</a>}
          <div className="row" style={{ gap: 6 }}>
            {p.status !== "shortlisted" && <button className="btn btn-primary btn-sm" onClick={() => set(p, "shortlisted")}><Check size={14} /> Shortlist</button>}
            {p.status !== "declined" && <button className="btn btn-outline btn-sm" onClick={() => set(p, "declined")}><X size={14} /> Decline</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Requirements() {
  const { user } = useAuth();
  const org = user.account_type === "organization";
  const toast = useToast();
  const { items: workers } = useProviders({ group: "worker", available: "1" }, { skip: org });
  const [list, setList] = useState(null);
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState({});
  const [hire, setHire] = useState(null);
  const [busy, setBusy] = useState(false);
  const blank = { title: "", project_type: org ? "Bridge" : "Residential site", locality: "gachibowli", scale: "", budget: "", start: "", duration: "", trades: org ? ["Developer"] : ["Mason"], description: "" };
  const tradeChoices = org ? ["Developer", "Construction company", "Interior designer", ...TRADES] : TRADES;

  const load = useCallback(() => requirementsApi.mine().then((r) => setList(r.results)).catch(() => setList([])), []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (form.id) await requirementsApi.update(form.id, form);
      else await requirementsApi.create(form);
      toast(form.id ? "Saved." : org ? "Project posted. Developers and contractors can now send proposals." : "Requirement posted. Matching workers see it under Opportunities.");
      setForm(null);
      load();
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (r) => {
    await requirementsApi.update(r.id, { status: r.status === "open" ? "closed" : "open" });
    load();
  };
  const remove = async (r) => {
    await requirementsApi.remove(r.id);
    toast("Deleted.");
    load();
  };
  const toggleTrade = (t) => setForm({ ...form, trades: form.trades.includes(t) ? form.trades.filter((x) => x !== t) : [...form.trades, t] });

  return (
    <>
      <PageHeader
        icon={ClipboardList}
        title={org ? "Projects & proposals" : "Hire workers"}
        subtitle={org ? "Post large projects such as bridges, airports or campuses. Developers and contractors send proposals." : "Post what your site needs and get proposals, or send a job request to an available worker directly."}
      >
        <button className="btn btn-primary" onClick={() => setForm(blank)} id="post-requirement"><Plus size={16} /> {org ? "Post a project" : "Post a requirement"}</button>
      </PageHeader>

      {list === null ? (
        <div className="skeleton" style={{ height: 160 }} />
      ) : list.length === 0 ? (
        <Empty icon={ClipboardList} title="Nothing posted yet" text={org ? "Post your first project to start receiving proposals." : "Post a requirement to find workers for your site."} />
      ) : (
        <div className="stack">
          {list.map((r) => {
            const matches = org ? [] : workers.filter((w) => r.trades.some((t) => (w.trade || "").toLowerCase().includes(t.toLowerCase()))).slice(0, 4);
            return (
              <article key={r.id} className="card card-pad stack" id={`req-${r.id}`}>
                <div className="row-between" style={{ alignItems: "flex-start", gap: 10 }}>
                  <div>
                    <div className="row wrap" style={{ gap: 8 }}>
                      <h3>{r.title}</h3>
                      <span className={`badge ${r.status === "open" ? "" : "badge-rose"}`}>{r.status === "open" ? "Open" : "Closed"}</span>
                    </div>
                    <div className="row wrap muted small" style={{ gap: 12, marginTop: 4 }}>
                      {r.project_type && <span className="badge badge-navy">{r.project_type}</span>}
                      {r.locality && <span className="row" style={{ gap: 4 }}><MapPin size={13} /> {locName(r.locality)}</span>}
                      {r.start && <span>Starts {r.start}</span>}
                      {r.duration && <span>{r.duration}</span>}
                      {r.scale && <span>{r.scale}</span>}
                      {r.budget && <span>Budget {r.budget}</span>}
                    </div>
                    <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                      {r.trades.map((t) => <span key={t} className="tag">{t}</span>)}
                    </div>
                    {r.description && <p className="small muted" style={{ margin: "8px 0 0" }}>{r.description}</p>}
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => setForm({ ...blank, ...r })}>Edit</button>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleStatus(r)}>{r.status === "open" ? "Close" : "Reopen"}</button>
                    <button className="icon-btn" onClick={() => remove(r)} aria-label="Delete requirement"><Trash2 size={15} /></button>
                  </div>
                </div>
                <hr className="divider" />
                <button className="row strong small" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", gap: 6 }} onClick={() => setOpen({ ...open, [r.id]: !open[r.id] })} id={`proposals-${r.id}`}>
                  <Users size={15} /> Proposals ({r.proposals_count}) <ChevronDown size={14} style={{ transform: open[r.id] ? "rotate(180deg)" : "none" }} />
                </button>
                {open[r.id] && <Proposals req={r} />}
                {!org && (
                  <>
                    <p className="strong small row" style={{ marginTop: 6 }}><Users size={15} /> Available workers for these trades</p>
                    <div className="grid grid-4">
                      {matches.map((m) => (
                        <div key={m.id} className="card stack" style={{ padding: 14, gap: 6, background: "var(--bg)" }}>
                          <strong className="small">{m.name}</strong>
                          <span className="muted tiny">{[m.trade, m.dailyRate && `₹${m.dailyRate}/day`, locName(m.locality)].filter(Boolean).join(" · ")}</span>
                          {m.rating > 0 && <Stars value={m.rating} />}
                          <button className="btn btn-primary btn-sm" onClick={() => setHire({ worker: m, req: r })}><Send size={14} /> Send job request</button>
                        </div>
                      ))}
                      {matches.length === 0 && <p className="muted small">No available workers for these trades right now. They can still find this under Opportunities.</p>}
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit" : org ? "Post a project" : "Post a requirement"} width={620}>
        {form && (
          <form className="stack" onSubmit={save}>
            <div className="field"><label className="label" htmlFor="r-title">Title</label><input id="r-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={160} placeholder={org ? "Flyover at Shamshabad junction" : "Brickwork for G+2 house"} /></div>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label className="label" htmlFor="r-type">Project type</label>
                <select id="r-type" className="select" value={form.project_type} onChange={(e) => setForm({ ...form, project_type: e.target.value })}>
                  {(org ? ["Bridge", "Airport", "Metro / rail", "Campus", "Hospital", "Commercial complex", "Housing project"] : ["Residential site", "Apartment project", "Renovation", "Commercial site"]).map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="r-loc">Location</label>
                <select id="r-loc" className="select" value={form.locality || ""} onChange={(e) => setForm({ ...form, locality: e.target.value })}>
                  {LOCALITIES.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
                </select>
              </div>
              <div className="field"><label className="label" htmlFor="r-start">Start</label><input id="r-start" className="input" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} placeholder="March 2027" maxLength={40} /></div>
              <div className="field"><label className="label" htmlFor="r-dur">Duration</label><input id="r-dur" className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder={org ? "18 months" : "3 weeks"} maxLength={40} /></div>
              <div className="field"><label className="label" htmlFor="r-scale">{org ? "Scale" : "Workers needed"}</label><input id="r-scale" className="input" value={form.scale} onChange={(e) => setForm({ ...form, scale: e.target.value })} placeholder={org ? "120 units / 40,000 sq ft" : "4 masons, 2 helpers"} maxLength={80} /></div>
              <div className="field"><label className="label" htmlFor="r-budget">Budget</label><input id="r-budget" className="input" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} placeholder={org ? "₹30–45 Cr" : "₹900/day"} maxLength={60} /></div>
            </div>
            <div className="field"><label className="label" htmlFor="r-desc">Details</label><textarea id="r-desc" className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Scope, site conditions, documents needed…" /></div>
            <div>
              <p className="label" style={{ marginBottom: 8 }}>Who you need</p>
              <div className="row wrap" style={{ gap: 6 }}>
                {tradeChoices.map((t) => (
                  <button type="button" key={t} className={`chip ${form.trades.includes(t) ? "active" : ""}`} onClick={() => toggleTrade(t)}>{t}</button>
                ))}
              </div>
            </div>
            <button className="btn btn-primary" disabled={busy || !form.trades.length} id="save-requirement">{busy ? "Saving…" : form.id ? "Save" : "Post"}</button>
          </form>
        )}
      </Modal>
      <EnquiryModal
        open={!!hire}
        onClose={() => setHire(null)}
        kind="job"
        to={hire && { slug: hire.worker.id, name: hire.worker.name }}
        subject={hire && `${hire.req.title} · ${locName(hire.req.locality)}`}
        defaultMessage={hire ? `Hi, we need ${hire.worker.trade?.toLowerCase() || "help"} for "${hire.req.title}"${hire.req.start ? ` starting ${hire.req.start}` : ""}. Are you available?` : ""}
        item={hire && { type: "requirement", id: hire.req.id, title: hire.req.title }}
      />
    </>
  );
}
