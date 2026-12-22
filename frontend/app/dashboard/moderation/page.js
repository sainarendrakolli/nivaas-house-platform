"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, FileText, MapPin, Phone, ShieldCheck, X } from "lucide-react";
import { Logo } from "@/components/dash/ProviderBits";
import { Empty, Modal, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { providersApi } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { isModerator, STATUS_TONE } from "@/lib/providers";

const TABS = [
  ["to_verify", "Asked for verification"],
  ["unverified", "Live, not verified"],
  ["approved", "Verified"],
  ["rejected", "Rejected"],
  ["suspended", "Suspended"],
];

export default function Moderation() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState("to_verify");
  const [state, setState] = useState({ items: [], loading: true, error: "" });
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState("");

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    providersApi
      .queue(tab)
      .then((r) => setState({ items: r.results, loading: false, error: "" }))
      .catch((e) => setState({ items: [], loading: false, error: e.message }));
  }, [tab]);

  useEffect(() => {
    if (isModerator(user)) load();
  }, [load, user]);

  if (!isModerator(user)) return <Empty icon={ShieldCheck} title="Moderators only" text="Ask an admin to give your account the moderator role." />;

  const act = async (p, action, why) => {
    try {
      await providersApi.moderate(p.id, action, why);
      toast(action === "approve" ? `${p.display_name} verified and notified` : action === "suspend" ? `${p.display_name} suspended` : `${p.display_name} sent back with your note`);
      setReject(null);
      setReason("");
      load();
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <>
      <PageHeader icon={ShieldCheck} title="Partner verification" subtitle="Partners go live as soon as they register. Verify them here to give them the Verified badge, or suspend to hide them. Each decision emails the partner." />
      <div className="tabs" style={{ marginBottom: 18 }}>
        {TABS.map(([v, l]) => (
          <button key={v} className={`tab ${tab === v ? "active" : ""}`} onClick={() => setTab(v)} id={`mod-${v}`}>{l}</button>
        ))}
      </div>
      {state.loading ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : state.error ? (
        <Empty icon={ShieldCheck} title="Couldn't load the queue" text={state.error} />
      ) : state.items.length === 0 ? (
        <Empty icon={BadgeCheck} title={tab === "to_verify" ? "Nothing waiting" : "Nothing here"} text={tab === "to_verify" ? "Partners who request the Verified badge show up here." : ""} />
      ) : (
        <div className="stack">
          {state.items.map((p) => (
            <article key={p.id} className="card card-pad stack fade-up" style={{ gap: 12 }}>
              <div className="row-between wrap" style={{ alignItems: "flex-start" }}>
                <div className="row" style={{ gap: 12 }}>
                  <Logo src={p.logo} name={p.display_name} size={48} />
                  <div>
                    <div className="row"><h3 style={{ fontSize: 18 }}>{p.display_name}</h3>{p.verified_at && p.status === "approved" ? <span className="badge"><BadgeCheck size={12} /> Verified</span> : <span className={`badge ${STATUS_TONE[p.status]}`}>{p.status === "approved" ? "Live" : p.status_label}</span>}</div>
                    <div className="muted small">{p.category_name} · {p.owner_email}</div>
                  </div>
                </div>
                <span className="muted tiny">{p.submitted_at ? `Submitted ${fmtDate(p.submitted_at)}` : `Created ${fmtDate(p.created_at)}`}</span>
              </div>
              <div className="row wrap small muted" style={{ gap: 16 }}>
                {p.locality && <span className="row" style={{ gap: 4 }}><MapPin size={14} /> {p.locality.name}</span>}
                {p.phone && <span className="row" style={{ gap: 4 }}><Phone size={14} /> {p.phone}</span>}
                <span>{p.years_experience} yrs experience</span>
              </div>
              {p.bio && <p className="small">{p.bio}</p>}
              {Object.keys(p.attributes || {}).length > 0 && (
                <div className="row wrap" style={{ gap: 6 }}>
                  {Object.entries(p.attributes).map(([k, v]) => <span key={k} className="tag">{k.replace(/_/g, " ")}: {Array.isArray(v) ? v.join(", ") : String(v)}</span>)}
                </div>
              )}
              <div className="row wrap" style={{ gap: 8 }}>
                {p.documents.length === 0 ? <span className="muted tiny">No documents uploaded</span> : p.documents.map((d) => (
                  <a key={d.id} href={d.file} target="_blank" rel="noreferrer" className="chip"><FileText size={14} /> {d.doc_type_label}</a>
                ))}
              </div>
              {p.rejection_reason && <p className="small" style={{ color: "var(--rose)" }}>Previous note: {p.rejection_reason}</p>}
              <div className="row wrap">
                {!(p.status === "approved" && p.verified_at) && (
                  <button className="btn btn-primary btn-sm" onClick={() => act(p, "approve")} id={`approve-${p.slug}`}><BadgeCheck size={15} /> {p.status === "suspended" ? "Restore & verify" : "Verify"}</button>
                )}
                {p.status !== "rejected" && p.status !== "suspended" && <button className="btn btn-outline btn-sm" onClick={() => setReject(p)}><X size={15} /> Reject</button>}
                {p.status === "approved" && <button className="btn btn-outline btn-sm" onClick={() => act(p, "suspend")}>Suspend</button>}
              </div>
            </article>
          ))}
        </div>
      )}
      <Modal open={!!reject} onClose={() => setReject(null)} title={`Reject ${reject?.display_name}`} subtitle="The partner sees this note and can fix and resubmit.">
        <form className="stack" onSubmit={(e) => { e.preventDefault(); act(reject, "reject", reason); }}>
          <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} required placeholder="e.g. The RERA certificate is blurry. Please upload a clear copy." aria-label="Reason" />
          <button className="btn btn-primary">Send back to partner</button>
        </form>
      </Modal>
    </>
  );
}
