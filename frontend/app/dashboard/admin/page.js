"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Settings2 } from "lucide-react";
import { Empty, PageHeader, Stars, Stat } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { adminApi, buildApi } from "@/lib/api";
import { LOCALITIES } from "@/lib/data/localities";
import { fmtDate } from "@/lib/format";
import { isModerator } from "@/lib/providers";
import { BarChart3, Boxes, Building2, ClipboardList, MessageSquare, Package, Bot, Users } from "lucide-react";

const TABS = [["overview", "Overview"], ["listings", "Listings"], ["reviews", "Reviews"], ["prices", "Material prices"], ["sidebar", "Build sidebar"]];

function Overview() {
  const [m, setM] = useState(null);
  useEffect(() => {
    adminApi.metrics().then(setM).catch(() => setM({}));
  }, []);
  if (!m) return <div className="skeleton" style={{ height: 200 }} />;
  const users = Object.values(m.users || {}).reduce((a, b) => a + b, 0);
  const partners = Object.values(m.partners || {}).reduce((a, b) => a + b, 0);
  return (
    <div className="stack">
      <div className="grid grid-4">
        <Stat icon={Users} value={users} label={`Accounts (+${m.users_week} this week)`} />
        <Stat icon={Building2} value={partners} label={`Partners · ${m.verified} verified`} />
        <Stat icon={MessageSquare} value={m.threads} label={`Enquiries & bookings (+${m.threads_week})`} />
        <Stat icon={Package} value={m.orders} label={`Orders (+${m.orders_week})`} />
        <Stat icon={Boxes} value={`${m.listings?.homes || 0} / ${m.listings?.lands || 0}`} label="Homes / plots listed" />
        <Stat icon={BarChart3} value={m.listings?.products || 0} label="Products" />
        <Stat icon={ClipboardList} value={`${m.requirements} / ${m.proposals}`} label="Open requirements / proposals" />
        <Stat icon={Bot} value={m.assistant_week} label="Assistant questions this week" />
      </div>
      <div className="card card-pad">
        <h3>Accounts by type</h3>
        <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
          {Object.entries(m.users || {}).map(([k, v]) => <span key={k} className="tag">{k || "admin"}: {v}</span>)}
        </div>
      </div>
    </div>
  );
}

function Listings() {
  const toast = useToast();
  const [kind, setKind] = useState("lands");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const load = useCallback(() => adminApi.listings({ kind, q }).then((r) => setRows(r.results)).catch(() => setRows([])), [kind, q]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  const act = async (r) => {
    const res = await adminApi.hideListing(kind, r.id, r.admin_hidden ? "restore" : "hide");
    setRows((l) => l.map((x) => (x.id === r.id ? { ...x, admin_hidden: res.admin_hidden } : x)));
    toast(res.admin_hidden ? "Hidden from customers." : "Visible again.");
  };
  return (
    <div className="stack">
      <div className="row wrap" style={{ gap: 8 }}>
        {[["lands", "Plots"], ["listings", "Homes"], ["products", "Products"], ["portfolio", "Past work"]].map(([k, l]) => (
          <button key={k} className={`chip ${kind === k ? "active" : ""}`} onClick={() => setKind(k)}>{l}</button>
        ))}
        <input className="input" style={{ maxWidth: 260, marginLeft: "auto" }} placeholder="Search title or partner…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search listings" />
      </div>
      {rows === null ? <div className="skeleton" style={{ height: 160 }} /> : rows.length === 0 ? <Empty title="Nothing here" /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th /><th>Title</th><th>Partner</th><th>Status</th><th>Added</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ opacity: r.admin_hidden ? 0.55 : 1 }}>
                  <td style={{ width: 64 }}>{r.photo ? <img src={r.photo} alt="" style={{ width: 56, height: 40, objectFit: "cover", borderRadius: 6 }} /> : <span className="muted tiny">No photo</span>}</td>
                  <td className="strong small">{r.title}</td>
                  <td className="small">{r.provider}</td>
                  <td>{r.admin_hidden ? <span className="badge badge-rose">Hidden by admin</span> : <span className="badge">{r.status}</span>}</td>
                  <td className="small">{fmtDate(r.created_at)}</td>
                  <td><button className="btn btn-outline btn-sm" onClick={() => act(r)}>{r.admin_hidden ? <><Eye size={14} /> Restore</> : <><EyeOff size={14} /> Hide</>}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Reviews() {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    adminApi.reviews().then((r) => setRows(r.results)).catch(() => setRows([]));
  }, []);
  const act = async (r) => {
    const res = await adminApi.setReview(r.id, r.status === "hidden" ? "restore" : "hide");
    setRows((l) => l.map((x) => (x.id === r.id ? { ...x, status: res.status } : x)));
    toast(res.status === "hidden" ? "Review hidden; rating recalculated." : "Review restored.");
  };
  if (rows === null) return <div className="skeleton" style={{ height: 160 }} />;
  if (!rows.length) return <Empty title="No reviews yet" />;
  return (
    <div className="stack" style={{ gap: 8 }}>
      {rows.map((r) => (
        <div key={r.id} className="card card-pad row-between" style={{ gap: 12, opacity: r.status === "hidden" ? 0.55 : 1, alignItems: "flex-start" }}>
          <div style={{ minWidth: 0 }}>
            <div className="row wrap" style={{ gap: 8 }}><strong className="small">{r.provider}</strong><Stars value={r.rating} /><span className="muted tiny">by {r.author_name} · {fmtDate(r.created_at)}</span></div>
            {r.body && <p className="small" style={{ margin: "6px 0 0" }}>{r.body}</p>}
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => act(r)}>{r.status === "hidden" ? "Restore" : "Hide"}</button>
        </div>
      ))}
    </div>
  );
}

const MATERIALS = [["cement", "Cement (per bag)"], ["steel", "TMT steel (per kg)"], ["sand", "Sand (per cft)"], ["aggregate", "Aggregate (per cft)"], ["bricks", "Bricks (per piece)"], ["labour_economy", "Labour economy (per sq ft)"], ["labour_standard", "Labour standard (per sq ft)"], ["labour_premium", "Labour premium (per sq ft)"]];

function Prices() {
  const toast = useToast();
  const [locality, setLocality] = useState("");
  const [current, setCurrent] = useState({});
  const [draft, setDraft] = useState({});
  const [history, setHistory] = useState([]);
  const load = useCallback(() => {
    buildApi.prices(locality || undefined).then((r) => setCurrent(r.prices)).catch(() => {});
    adminApi.prices().then(setHistory).catch(() => {});
  }, [locality]);
  useEffect(() => {
    load();
    setDraft({});
  }, [load]);
  const save = async () => {
    const rows = Object.entries(draft).filter(([, v]) => v !== "" && +v > 0).map(([material, price]) => ({ material, price: +price, locality: locality || null }));
    if (!rows.length) return;
    try {
      await adminApi.addPrices(rows);
      toast(`${rows.length} price${rows.length > 1 ? "s" : ""} updated. The estimator uses them now.`);
      setDraft({});
      load();
    } catch (e) {
      toast(e.message);
    }
  };
  return (
    <div className="stack">
      <div className="row wrap" style={{ gap: 8 }}>
        <select className="select" style={{ maxWidth: 260 }} value={locality} onChange={(e) => setLocality(e.target.value)} aria-label="Locality">
          <option value="">Whole city (default rates)</option>
          {LOCALITIES.map((l) => <option key={l.slug} value={l.slug}>{l.name} (local override)</option>)}
        </select>
        <button className="btn btn-primary btn-sm" onClick={save} disabled={!Object.values(draft).some((v) => +v > 0)} id="prices-save">Save new prices</button>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Material</th><th className="num">Current</th><th>Source</th><th>Updated</th><th>New price (₹)</th></tr></thead>
          <tbody>
            {MATERIALS.map(([k, l]) => (
              <tr key={k}>
                <td className="small strong">{l}</td>
                <td className="num">₹{current[k]?.price ?? "—"}</td>
                <td className="small">{current[k]?.scope === "locality" ? "This locality" : "City default"}</td>
                <td className="small">{current[k]?.date ? fmtDate(current[k].date) : "—"}</td>
                <td><input className="input" style={{ maxWidth: 140 }} type="number" min="0" step="0.01" value={draft[k] ?? ""} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} aria-label={`New price for ${l}`} id={`price-${k}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary className="small strong" style={{ cursor: "pointer" }}>Price history ({history.length})</summary>
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="table">
            <thead><tr><th>Material</th><th>Where</th><th className="num">Price</th><th>Date</th><th>Source</th></tr></thead>
            <tbody>{history.slice(0, 80).map((h) => <tr key={h.id}><td className="small">{h.label}</td><td className="small">{h.locality_name}</td><td className="num">₹{h.price}</td><td className="small">{fmtDate(h.effective_date)}</td><td className="small">{h.source}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Sidebar() {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    buildApi.steps(true).then(setRows).catch(() => setRows([]));
  }, []);
  const move = (i, d) => setRows((r) => {
    const n = [...r];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    return n;
  });
  const save = async () => {
    setRows(await buildApi.saveSteps(rows));
    toast("Sidebar saved. Customers see it on their next page load.");
  };
  if (!rows) return <div className="skeleton" style={{ height: 160 }} />;
  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      {rows.map((r, i) => (
        <div key={r.code} className="card row" style={{ padding: 10, gap: 10 }}>
          <div className="stack" style={{ gap: 2 }}>
            <button className="icon-btn" style={{ width: 26, height: 22 }} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={12} /></button>
            <button className="icon-btn" style={{ width: 26, height: 22 }} disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={12} /></button>
          </div>
          <input className="input" value={r.label} maxLength={40} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label={`Label for ${r.code}`} />
          <label className="row small" style={{ gap: 4, whiteSpace: "nowrap" }}><input type="checkbox" checked={r.enabled} disabled={r.code === "overview"} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, enabled: e.target.checked } : x)))} /> Shown</label>
          <label className="row small" style={{ gap: 4, whiteSpace: "nowrap" }}><input type="checkbox" checked={r.soon} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, soon: e.target.checked } : x)))} /> “Soon”</label>
        </div>
      ))}
      <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} onClick={save} id="steps-save">Save sidebar</button>
    </div>
  );
}

export default function AdminTools() {
  const { user } = useAuth();
  const [tab, setTab] = useState("overview");
  if (!isModerator(user)) return <Empty title="Admins only" />;
  return (
    <>
      <PageHeader icon={Settings2} title="Admin tools" subtitle="Platform numbers, listing and review moderation, material prices and the Build sidebar." />
      <div className="row wrap" style={{ gap: 8, marginBottom: 16 }}>
        {TABS.map(([k, l]) => <button key={k} className={`chip ${tab === k ? "active" : ""}`} onClick={() => setTab(k)} id={`admin-tab-${k}`}>{l}</button>)}
      </div>
      {tab === "overview" && <Overview />}
      {tab === "listings" && <Listings />}
      {tab === "reviews" && <Reviews />}
      {tab === "prices" && <Prices />}
      {tab === "sidebar" && <Sidebar />}
    </>
  );
}
