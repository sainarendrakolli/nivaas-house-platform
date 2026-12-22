"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, BadgeCheck, Clock, FileText, MapPin, Save, Send, Trash2, Upload, UserRound } from "lucide-react";
import { Avatar, Stars } from "@/components/ui";
import { PhotoPicker } from "@/components/ui/Photos";
import { PageHeader } from "@/components/ui";
import { locName } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { listingsApi, providersApi } from "@/lib/api";
import { LOCALITIES } from "@/lib/data/localities";
import { fmtDate } from "@/lib/format";
import { STATUS_TONE, useMyProvider } from "@/lib/providers";

const NAME_LABEL = { developer: "Company name", interior: "Studio / team name", worker: "Full name", shop: "Shop name", land_seller: "Business or seller name", organization: "Organization name" };
const DOC_TYPES = [
  ["rera", "RERA certificate"],
  ["gst", "GST certificate"],
  ["id_proof", "ID proof"],
  ["licence", "Trade / business licence"],
  ["other", "Other"],
];
const FIELD_LABEL = { display_name: "Name", locality: "Base locality", phone: "Phone" };

export default function Profile() {
  const { user } = useAuth();
  const type = user.account_type;
  const toast = useToast();
  const { provider, loading, reload, setProvider } = useMyProvider();
  const [cats, setCats] = useState([]);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [docType, setDocType] = useState(type === "developer" ? "rera" : "id_proof");
  const fileRef = useRef(null);

  useEffect(() => {
    providersApi.categories(type).then((c) => setCats(c.filter((x) => !c.some((y) => y.parent === x.code)))).catch(() => {});
  }, [type]);

  useEffect(() => {
    if (loading) return;
    const p = provider;
    setF({
      category: p?.category || "",
      display_name: p?.display_name || user.name || "",
      phone: p?.phone || user.phone || "",
      years_experience: p?.years_experience ?? 0,
      locality_slug: p?.locality?.slug || "gachibowli",
      bio: p?.bio || "",
      attributes: Object.fromEntries(Object.entries(p?.attributes || {}).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : v])),
    });
  }, [loading, provider, user]);

  useEffect(() => {
    if (f && !f.category && cats.length) setF((x) => ({ ...x, category: cats[0].code }));
  }, [cats, f]);

  const schema = useMemo(() => cats.find((c) => c.code === f?.category)?.attribute_schema || cats[0]?.attribute_schema || [], [cats, f?.category]);

  if (loading || !f) return <div className="skeleton" style={{ height: 420 }} />;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setAttr = (k) => (e) => setF({ ...f, attributes: { ...f.attributes, [k]: e.target.value } });

  const save = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { ...f, years_experience: +f.years_experience || 0 };
      const p = provider ? await providersApi.update(body) : await providersApi.create(body);
      setProvider(p);
      toast(provider ? "Profile saved. Customers see the changes now." : "Profile created.");
      return p;
    } catch (err) {
      const d = err.data || {};
      setError(typeof d === "object" && !d.detail ? Object.entries(d).map(([k, v]) => `${k}: ${[].concat(typeof v === "object" && !Array.isArray(v) ? Object.values(v) : v).join(" ")}`).join(" · ") : err.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const saved = await save();
    if (!saved) return;
    setBusy(true);
    try {
      setProvider(await providersApi.submit());
      toast("Request sent. We'll email you once you're verified.");
    } catch (err) {
      setError(err.data?.missing ? `Complete these first: ${err.data.missing.map(labelFor(schema)).join(", ")}` : err.message);
    } finally {
      setBusy(false);
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("Files must be under 5 MB.");
    setBusy(true);
    try {
      await providersApi.uploadDoc(docType, file);
      await reload();
      toast("Document uploaded");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };


  return (
    <>
      <PageHeader icon={UserRound} title="Profile" subtitle="This is what customers see. Keep it complete with a logo and photos to get more enquiries." />

      <StatusCard provider={provider} schema={schema} onSubmit={submit} busy={busy} />

      <form className="card card-pad stack fade-up" onSubmit={save} style={{ marginTop: 18 }}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
          <div className="field">
            <label className="label" htmlFor="pf-name">{NAME_LABEL[type]}</label>
            <input id="pf-name" className="input" value={f.display_name} onChange={set("display_name")} required maxLength={120} />
          </div>
          {cats.length > 1 && (
            <div className="field">
              <label className="label" htmlFor="pf-category">{type === "worker" ? "Trade" : "Category"}</label>
              <select id="pf-category" className="select" value={f.category} onChange={set("category")}>
                {cats.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            </div>
          )}
          <div className="field">
            <label className="label" htmlFor="pf-phone">Phone</label>
            <input id="pf-phone" className="input" inputMode="tel" value={f.phone} onChange={set("phone")} maxLength={15} />
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-locality">Base locality</label>
            <select id="pf-locality" className="select" value={f.locality_slug} onChange={set("locality_slug")}>
              {LOCALITIES.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-years">Years of experience</label>
            <input id="pf-years" type="number" min="0" max="80" className="input" value={f.years_experience} onChange={set("years_experience")} />
          </div>
          {schema.map((a) => (
            <div className="field" key={a.key}>
              <label className="label" htmlFor={`pf-${a.key}`}>{a.label}{a.required ? " *" : ""}</label>
              <input id={`pf-${a.key}`} className="input" type={a.type === "int" ? "number" : "text"} min={a.type === "int" ? 0 : undefined} value={f.attributes[a.key] ?? ""} onChange={setAttr(a.key)} placeholder={a.type === "list" ? "Comma separated" : ""} />
            </div>
          ))}
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label className="label" htmlFor="pf-bio">About</label>
            <textarea id="pf-bio" className="textarea" value={f.bio} onChange={set("bio")} maxLength={2000} />
          </div>
        </div>
        {error && <p className="small" style={{ color: "var(--rose)" }}>{error}</p>}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn btn-primary" disabled={busy || !f.display_name.trim()} id="save-profile"><Save size={16} /> {provider ? "Save changes" : "Create profile"}</button>
        </div>
      </form>

      {provider && (
        <section className="card card-pad stack" style={{ marginTop: 18 }}>
          <div className="row-between wrap">
            <div>
              <h3>Verification documents</h3>
              <p className="muted small">PDF, JPG or PNG, up to 5 MB. Only our team sees these.</p>
            </div>
            <div className="row">
              <select className="select" value={docType} onChange={(e) => setDocType(e.target.value)} aria-label="Document type" style={{ width: "auto" }}>
                {DOC_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" hidden onChange={upload} id="doc-file" />
              <button type="button" className="btn btn-outline" onClick={() => fileRef.current?.click()} disabled={busy}><Upload size={16} /> Upload</button>
            </div>
          </div>
          {provider.documents.length === 0 ? (
            <p className="muted small">No documents yet. A licence or ID speeds up verification.</p>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              {provider.documents.map((d) => (
                <div key={d.id} className="row-between" style={{ padding: 12, borderRadius: 12, background: "var(--bg)", border: "1px solid var(--border)" }}>
                  <a href={d.file} target="_blank" rel="noreferrer" className="row small"><FileText size={16} /> {d.doc_type_label}</a>
                  <div className="row">
                    {d.verified ? <span className="badge"><BadgeCheck size={12} /> Verified</span> : <span className="muted tiny">Uploaded {fmtDate(d.created_at)}</span>}
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Delete document"
                      onClick={async () => {
                        await providersApi.deleteDoc(d.id);
                        reload();
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {provider && <PhotosSection provider={provider} setProvider={setProvider} reload={reload} type={type} />}
    </>
  );
}

const labelFor = (schema) => (m) => {
  if (m.startsWith("attributes.")) return schema.find((a) => a.key === m.slice(11))?.label || m.slice(11);
  return FIELD_LABEL[m] || m;
};

function StatusCard({ provider, schema, onSubmit, busy }) {
  if (!provider)
    return (
      <div className="card card-pad row fade-up" style={{ gap: 14, background: "#eef3f8", borderColor: "#d5e0ec" }}>
        <UserRound size={22} style={{ color: "var(--navy)" }} />
        <div><strong>Create your profile</strong><p className="muted small">Fill in the details below and save. It goes live for customers straight away.</p></div>
      </div>
    );
  const s = provider.status;
  const missing = provider.missing || [];
  const live = s === "approved";
  const key = live ? (provider.verified ? "verified" : provider.submitted_at ? "requested" : "live") : s;
  const tone = {
    verified: ["var(--teal-50)", "var(--teal-100)", BadgeCheck, "Live · Verified"],
    requested: ["var(--teal-50)", "var(--teal-100)", Clock, "Live · Verification requested"],
    live: ["var(--teal-50)", "var(--teal-100)", BadgeCheck, "Live"],
    draft: ["#eef3f8", "#d5e0ec", Send, "Draft"],
    pending: ["#fffbeb", "#fde68a", Clock, "Under review"],
    rejected: ["#fff1f1", "#fecaca", AlertTriangle, "Needs changes"],
    suspended: ["#fff1f1", "#fecaca", AlertTriangle, "Hidden"],
  }[key];
  const Icon = tone[2];
  const text = {
    verified: "Customers near you can find you, with a Verified badge on your profile.",
    requested: "Customers can already find you. Our team is checking your details for the Verified badge.",
    live: missing.length ? `Customers can find you. Add ${missing.map(labelFor(schema)).join(", ")} to request the Verified badge.` : "Customers can find you. Upload a licence or ID and request the Verified badge to stand out.",
    draft: missing.length ? `Complete before submitting: ${missing.map(labelFor(schema)).join(", ")}.` : "Everything's filled in. Submit for verification to go live.",
    pending: "Our team is reviewing your changes. We'll email you when it's done.",
    rejected: `Needs changes: ${provider.rejection_reason}`,
    suspended: "Your profile is hidden from customers. Contact support.",
  }[key];
  const canAsk = key === "live" || key === "draft" || key === "rejected";
  return (
    <div className="card card-pad row-between wrap fade-up" style={{ background: tone[0], borderColor: tone[1] }} id="status-card">
      <div className="row" style={{ gap: 14, alignItems: "flex-start" }}>
        <Icon size={22} />
        <div>
          <div className="row"><strong>Status</strong><span className={`badge ${live ? "" : STATUS_TONE[s]}`} id="status-badge">{tone[3]}</span></div>
          <p className="small" style={{ marginTop: 4 }}>{text}</p>
        </div>
      </div>
      {canAsk && (
        <button className="btn btn-primary" onClick={onSubmit} disabled={busy || missing.length > 0} id="submit-verification">
          <Send size={16} /> {key === "live" ? "Request Verified badge" : key === "rejected" ? "Resubmit" : "Submit for verification"}
        </button>
      )}
    </div>
  );
}

function PhotosSection({ provider, setProvider, reload, type }) {
  const toast = useToast();
  const [logo, setLogo] = useState([]);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (fn, done) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      toast(done);
    } catch (e) {
      setError(e.data?.image?.[0] || e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-2" style={{ marginTop: 18, alignItems: "start" }}>
      <section className="card card-pad stack">
        <div>
          <h3>Logo and photos</h3>
          <p className="muted small">Your logo shows on every card. Photos appear on your public page: your office, team, showroom or best work.</p>
        </div>
        <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
          {provider.logo ? <img src={provider.logo} alt="" style={{ width: 84, height: 84, borderRadius: 18, objectFit: "cover", border: "1px solid var(--border)" }} /> : <Avatar name={provider.display_name} size={84} />}
          <div style={{ flex: 1 }}>
            <PhotoPicker id="logo-input" label="Logo" single files={logo} onFiles={setLogo} />
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn btn-primary btn-sm" disabled={!logo.length || busy} id="save-logo"
                onClick={() => run(async () => { setProvider(await providersApi.uploadLogo(logo[0])); setLogo([]); }, "Logo updated")}>Save logo</button>
              {provider.logo && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(async () => { await providersApi.removeLogo(); await reload(); }, "Logo removed")}>Remove</button>}
            </div>
          </div>
        </div>
        <hr className="divider" />
        <PhotoPicker
          id="gallery-input"
          label="Profile photos"
          files={files}
          onFiles={setFiles}
          existing={provider.photos || []}
          onRemoveExisting={(p) => run(async () => { await listingsApi.deletePhoto(p.id); await reload(); }, "Photo removed")}
        />
        {error && <p className="small" style={{ color: "var(--rose)" }}>{error}</p>}
        <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={!files.length || busy} id="save-gallery"
          onClick={() => run(async () => { await providersApi.uploadGallery(files); setFiles([]); await reload(); }, `${files.length} photo${files.length > 1 ? "s" : ""} added`)}>
          {busy ? <span className="spinner" /> : <><Upload size={16} /> Upload {files.length || ""} photo{files.length === 1 ? "" : "s"}</>}
        </button>
      </section>
      <PreviewCard provider={provider} type={type} />
    </div>
  );
}

function PreviewCard({ provider: p, type }) {
  const a = p.attributes || {};
  const cover = p.photos?.[0]?.image;
  const sub = { developer: (a.specialities || []).join(" · "), interior: a.style, shop: a.dealer_brands, worker: a.daily_rate ? `₹${a.daily_rate}/day` : "", land_seller: a.seller_kind, organization: a.sector }[type];
  return (
    <section className="stack" style={{ gap: 10 }}>
      <p className="label">How customers see you</p>
      <article className="card" style={{ overflow: "hidden" }} id="preview-card">
        {cover ? <img src={cover} alt="" style={{ width: "100%", height: 150, objectFit: "cover", display: "block" }} /> : <div style={{ height: 90, background: "linear-gradient(120deg, var(--teal-50), #eef3f8)" }} />}
        <div className="stack" style={{ padding: 16, gap: 8 }}>
          <div className="row" style={{ gap: 12 }}>
            {p.logo ? <img src={p.logo} alt="" style={{ width: 52, height: 52, borderRadius: 14, objectFit: "cover", marginTop: cover ? -34 : 0, border: "3px solid #fff" }} /> : <Avatar name={p.display_name} size={52} />}
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 6 }}><strong>{p.display_name}</strong>{p.verified && <BadgeCheck size={16} style={{ color: "var(--teal)" }} />}</div>
              <div className="muted tiny">{p.category_name}</div>
            </div>
          </div>
          <div className="row-between small">
            <span className="row muted" style={{ gap: 4 }}><MapPin size={13} /> {p.locality ? locName(p.locality.slug) : "Add your locality"}</span>
            <Stars value={p.rating} />
          </div>
          {sub && <span className="tag" style={{ alignSelf: "flex-start" }}>{sub}</span>}
          {p.bio ? <p className="muted small" style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{p.bio}</p> : <p className="muted small">Add an “About” so customers know what you do.</p>}
        </div>
      </article>
    </section>
  );
}
