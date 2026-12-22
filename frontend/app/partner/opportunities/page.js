"use client";

import { useCallback, useEffect, useState } from "react";
import { Briefcase, MapPin, Send, Sparkles } from "lucide-react";
import { Empty, Modal, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { requirementsApi } from "@/lib/api";
import { fmtDate, inr } from "@/lib/format";
import { locName } from "@/lib/hooks";

const TONE = { sent: "badge-amber", shortlisted: "", declined: "badge-rose" };

export default function Opportunities() {
  const toast = useToast();
  const [matching, setMatching] = useState(true);
  const [list, setList] = useState(null);
  const [mine, setMine] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    requirementsApi.opportunities(matching).then((r) => setList(r.results)).catch(() => setList([]));
    requirementsApi.myProposals().then(setMine).catch(() => {});
  }, [matching]);
  useEffect(() => {
    load();
  }, [load]);

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await requirementsApi.propose(form.req.id, { message: form.message, quote: form.quote ? Number(form.quote) : null, timeline: form.timeline });
      toast(`Proposal sent to ${form.req.owner.name}.`);
      setForm(null);
      load();
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader icon={Briefcase} title="Opportunities" subtitle="Projects and site requirements posted by organizations and developers. Send a proposal with your quote." />
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        <button className={`chip ${matching ? "active" : ""}`} onClick={() => setMatching(true)} id="opp-matching"><Sparkles size={14} /> Matching my trade</button>
        <button className={`chip ${!matching ? "active" : ""}`} onClick={() => setMatching(false)} id="opp-all">All open</button>
      </div>
      {list === null ? (
        <div className="skeleton" style={{ height: 160 }} />
      ) : list.length === 0 ? (
        <Empty icon={Briefcase} title={matching ? "Nothing matching right now" : "No open requirements"} text={matching ? "Try “All open”, or check back later." : "New projects appear here as they're posted."} />
      ) : (
        <div className="stack">
          {list.map((r) => (
            <article key={r.id} className="card card-pad stack" style={{ gap: 8 }} id={`opp-${r.id}`}>
              <div className="row-between" style={{ alignItems: "flex-start", gap: 10 }}>
                <div>
                  <div className="row wrap" style={{ gap: 8 }}>
                    <h3>{r.title}</h3>
                    {r.matches && <span className="badge"><Sparkles size={11} /> Matches you</span>}
                  </div>
                  <div className="row wrap muted small" style={{ gap: 12, marginTop: 4 }}>
                    <span>by <strong>{r.owner.name}</strong></span>
                    {r.project_type && <span className="badge badge-navy">{r.project_type}</span>}
                    {r.locality && <span className="row" style={{ gap: 4 }}><MapPin size={13} /> {locName(r.locality)}</span>}
                    {r.start && <span>Starts {r.start}</span>}
                    {r.duration && <span>{r.duration}</span>}
                    {r.scale && <span>{r.scale}</span>}
                    {r.budget && <span>Budget {r.budget}</span>}
                    <span>Posted {fmtDate(r.created_at)}</span>
                  </div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>{r.trades.map((t) => <span key={t} className="tag">{t}</span>)}</div>
                  {r.description && <p className="small muted" style={{ margin: "8px 0 0" }}>{r.description}</p>}
                </div>
                {r.my_proposal ? (
                  <span className={`badge ${TONE[r.my_proposal.status]}`}>Proposal {r.my_proposal.status}</span>
                ) : (
                  <button className="btn btn-primary btn-sm" onClick={() => setForm({ req: r, message: "", quote: "", timeline: "" })} id={`propose-${r.id}`}><Send size={14} /> Send proposal</button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {mine.length > 0 && (
        <section className="stack" style={{ marginTop: 28 }}>
          <h3>My proposals</h3>
          <div className="stack" style={{ gap: 8 }}>
            {mine.map((p) => (
              <div key={p.id} className="card card-pad row-between" style={{ gap: 10 }}>
                <span><strong className="small">{p.requirement_title}</strong><span className="muted tiny" style={{ display: "block" }}>{[p.quote && inr(p.quote), p.timeline, fmtDate(p.created_at)].filter(Boolean).join(" · ")}</span></span>
                <span className={`badge ${TONE[p.status]}`}>{p.status_label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title="Send a proposal" subtitle={form && `${form.req.title} · ${form.req.owner.name}`} width={560}>
        {form && (
          <form className="stack" onSubmit={send}>
            <div className="field"><label className="label" htmlFor="p-msg">Your proposal</label><textarea id="p-msg" className="textarea" rows={5} required maxLength={3000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Relevant experience, team size, how you'd approach it…" /></div>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field"><label className="label" htmlFor="p-quote">Quote (₹, optional)</label><input id="p-quote" type="number" min="0" className="input" value={form.quote} onChange={(e) => setForm({ ...form, quote: e.target.value })} /></div>
              <div className="field"><label className="label" htmlFor="p-time">Timeline</label><input id="p-time" className="input" maxLength={60} value={form.timeline} onChange={(e) => setForm({ ...form, timeline: e.target.value })} placeholder="16 months" /></div>
            </div>
            <button className="btn btn-primary" disabled={busy} id="p-send"><Send size={15} /> {busy ? "Sending…" : "Send proposal"}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
