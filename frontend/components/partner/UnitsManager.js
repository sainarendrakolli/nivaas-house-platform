"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Modal } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { unitsApi } from "@/lib/api";
import { inr } from "@/lib/format";

const STATUSES = [["available", "Available"], ["held", "On hold"], ["booked", "Booked"], ["sold", "Sold"]];
const TONE = { available: "", held: "badge-amber", booked: "badge-navy", sold: "badge-rose" };

/** Edit every unit of a listing: status, price, BHK, size, facing; select several to update together. */
export default function UnitsManager({ listing, onClose, onChanged }) {
  const toast = useToast();
  const [units, setUnits] = useState(listing.units || []);
  const [tower, setTower] = useState(units[0]?.tower || "A");
  const [sel, setSel] = useState([]);
  const [edit, setEdit] = useState(null);
  const [bulk, setBulk] = useState({ status: "", price_per_sqft: "" });
  const towers = useMemo(() => [...new Set(units.map((u) => u.tower))], [units]);
  const floors = useMemo(() => {
    const by = {};
    units.filter((u) => u.tower === tower).forEach((u) => (by[u.floor] ||= []).push(u));
    return Object.keys(by).map(Number).sort((a, b) => b - a).map((f) => [f, by[f]]);
  }, [units, tower]);
  const counts = useMemo(() => Object.fromEntries(STATUSES.map(([s]) => [s, units.filter((u) => u.status === s).length])), [units]);

  const done = (next, msg) => {
    setUnits(next);
    onChanged?.();
    if (msg) toast(msg);
  };
  const saveUnit = async (e) => {
    e.preventDefault();
    try {
      const u = await unitsApi.update(listing.id, edit.id, { status: edit.status, price: Number(edit.price), bhk: Number(edit.bhk), built_up_sqft: Number(edit.built_up_sqft), carpet_sqft: Number(edit.carpet_sqft), facing: edit.facing });
      done(units.map((x) => (x.id === u.id ? u : x)), `${u.unit_no} saved`);
      setEdit(null);
    } catch (err) {
      toast(err.message);
    }
  };
  const applyBulk = async () => {
    const body = { ids: sel };
    if (bulk.status) body.status = bulk.status;
    if (bulk.price_per_sqft) body.price_per_sqft = Number(bulk.price_per_sqft);
    try {
      done(await unitsApi.bulk(listing.id, body), `${sel.length || units.length} units updated`);
      setSel([]);
      setBulk({ status: "", price_per_sqft: "" });
    } catch (err) {
      toast(err.message);
    }
  };
  const regenerate = async () => {
    if (!window.confirm("Rebuild all units from the listing's towers, floors and units per floor? Your unit edits will be lost.")) return;
    done(await unitsApi.regenerate(listing.id), "Units rebuilt");
    setSel([]);
  };
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <Modal open onClose={onClose} title={`Units · ${listing.title}`} subtitle={STATUSES.map(([s, l]) => `${counts[s]} ${l.toLowerCase()}`).join(" · ")} width={900}>
      <div className="stack">
        <div className="row wrap" style={{ gap: 8 }}>
          {towers.length > 1 && towers.map((t) => <button key={t} className={`chip ${tower === t ? "active" : ""}`} onClick={() => setTower(t)}>Tower {t}</button>)}
          <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={regenerate}><RefreshCw size={14} /> Rebuild units</button>
        </div>
        <div className="row wrap card" style={{ gap: 8, padding: 10, background: "var(--bg)" }}>
          <span className="small strong">{sel.length ? `${sel.length} selected` : "No selection: applies to all units"}</span>
          <select className="select" style={{ width: 150 }} value={bulk.status} onChange={(e) => setBulk({ ...bulk, status: e.target.value })} aria-label="Set status">
            <option value="">Status…</option>
            {STATUSES.map(([s, l]) => <option key={s} value={s}>{l}</option>)}
          </select>
          <input className="input" style={{ width: 170 }} type="number" min="1" placeholder="New ₹ per sq ft" value={bulk.price_per_sqft} onChange={(e) => setBulk({ ...bulk, price_per_sqft: e.target.value })} aria-label="Price per sq ft" />
          <button className="btn btn-primary btn-sm" disabled={!bulk.status && !bulk.price_per_sqft} onClick={applyBulk} id="units-apply">Apply</button>
          {sel.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setSel([])}>Clear</button>}
        </div>
        <div className="stack" style={{ gap: 6, maxHeight: "52vh", overflowY: "auto" }}>
          {floors.map(([f, list]) => (
            <div key={f} className="row" style={{ gap: 8, alignItems: "stretch" }}>
              <span className="muted small" style={{ width: 54, display: "grid", placeItems: "center" }}>Floor {f}</span>
              <div className="row wrap" style={{ gap: 6, flex: 1 }}>
                {list.map((u) => (
                  <div key={u.id} className="card" style={{ padding: 8, minWidth: 128, borderColor: sel.includes(u.id) ? "var(--teal)" : undefined, background: sel.includes(u.id) ? "var(--teal-50)" : undefined }}>
                    <label className="row small strong" style={{ gap: 6, cursor: "pointer" }}>
                      <input type="checkbox" checked={sel.includes(u.id)} onChange={() => toggle(u.id)} /> {u.unit_no}
                    </label>
                    <div className="muted tiny">{u.bhk} BHK · {u.built_up_sqft} sq ft · {u.facing}</div>
                    <div className="row-between" style={{ marginTop: 4 }}>
                      <span className="tiny strong">{inr(u.price)}</span>
                      <span className={`badge ${TONE[u.status]}`} style={{ fontSize: 10 }}>{STATUSES.find(([s]) => s === u.status)?.[1]}</span>
                    </div>
                    <button className="btn btn-ghost btn-sm" style={{ width: "100%", marginTop: 4, height: 26 }} onClick={() => setEdit({ ...u })} id={`unit-edit-${u.unit_no}`}>Edit</button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={`Edit ${edit.unit_no}`} width={480}>
          <form className="stack" onSubmit={saveUnit}>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field"><label className="label" htmlFor="u-status">Status</label>
                <select id="u-status" className="select" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{STATUSES.map(([s, l]) => <option key={s} value={s}>{l}</option>)}</select></div>
              <div className="field"><label className="label" htmlFor="u-price">Price (₹)</label><input id="u-price" type="number" min="1" className="input" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></div>
              <div className="field"><label className="label" htmlFor="u-bhk">BHK</label><input id="u-bhk" type="number" min="1" max="6" className="input" value={edit.bhk} onChange={(e) => setEdit({ ...edit, bhk: e.target.value })} /></div>
              <div className="field"><label className="label" htmlFor="u-facing">Facing</label>
                <select id="u-facing" className="select" value={edit.facing} onChange={(e) => setEdit({ ...edit, facing: e.target.value })}>{["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West"].map((x) => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label className="label" htmlFor="u-built">Built-up sq ft</label><input id="u-built" type="number" min="1" className="input" value={edit.built_up_sqft} onChange={(e) => setEdit({ ...edit, built_up_sqft: e.target.value })} /></div>
              <div className="field"><label className="label" htmlFor="u-carpet">Carpet sq ft</label><input id="u-carpet" type="number" min="1" className="input" value={edit.carpet_sqft} onChange={(e) => setEdit({ ...edit, carpet_sqft: e.target.value })} /></div>
            </div>
            <button className="btn btn-primary" id="u-save">Save unit</button>
          </form>
        </Modal>
      )}
    </Modal>
  );
}
