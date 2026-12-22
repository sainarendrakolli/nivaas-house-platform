"use client";

import { useState } from "react";
import { Eye, EyeOff, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { MapView } from "@/components/map";
import { errorText } from "@/components/auth/AuthFields";
import { Empty, Modal, PageHeader } from "@/components/ui";
import { Cover, Gallery, PhotoPicker } from "@/components/ui/Photos";
import { useToast } from "@/components/ui/Toast";
import { LOCALITIES } from "@/lib/data/localities";
import { useMine } from "@/lib/mine";
import { coverFirst } from "@/lib/listings";
import { roomsOf } from "@/lib/data/tours";
import RoomPhotos from "./RoomPhotos";

/**
 * Add / edit / hide / delete a partner's items with photos.
 * fields: [{ key, label, type: text|number|textarea|select|locality|list|variants|checkbox|pin, options, required, full, placeholder, hint }]
 */
export default function ItemManager({ kind, icon, title, subtitle, addLabel, noun, fields, blank, card, art, statuses = ["active", "hidden"], publicNote, rooms = false, extraActions }) {
  const { items, loading, error, save, remove, removePhoto, reload } = useMine(kind);
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [files, setFiles] = useState([]);
  const [roomRows, setRoomRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [gallery, setGallery] = useState(null);

  const open = (item) => {
    setFiles([]);
    setRoomRows(rooms && !item?.photos?.some((p) => p.room) ? [{ room: "Living room", files: [] }] : []);
    setFormError("");
    setForm(item ? { ...blank, ...toForm(item, fields), _id: item.id, _photos: item.photos } : { ...blank });
  };

  const submit = async (e) => {
    e.preventDefault();
    const missing = fields.filter((f) => f.required && (form[f.key] === "" || form[f.key] == null));
    if (missing.length) return setFormError(`Fill in: ${missing.map((f) => f.label).join(", ")}`);
    setBusy(true);
    setFormError("");
    try {
      await save(toBody(form, fields), files, form._id, roomRows);
      toast(form._id ? `${noun} updated` : `${noun} added. ${publicNote}`);
      setForm(null);
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const dropPhoto = async (p) => {
    await removePhoto(p.id);
    setForm((f) => ({ ...f, _photos: f._photos.filter((x) => x.id !== p.id) }));
  };

  const setStatus = async (item, status) => {
    try {
      await save({ status }, [], item.id);
      toast(status === "active" ? `${noun} is visible to customers` : status === "sold" ? `Marked as sold` : `${noun} hidden from customers`);
    } catch (err) {
      toast(errorText(err));
    }
  };

  return (
    <>
      <PageHeader icon={icon} title={title} subtitle={subtitle}>
        <button className="btn btn-primary" onClick={() => open(null)} id={`add-${kind}`}>
          <Plus size={16} /> {addLabel}
        </button>
      </PageHeader>

      {loading ? (
        <div className="grid grid-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 280 }} />)}</div>
      ) : error ? (
        <Empty icon={icon} title="Couldn't load" text={error} />
      ) : items.length === 0 ? (
        <Empty icon={icon} title={`No ${noun.toLowerCase()}s yet`} text={`Add your first ${noun.toLowerCase()} with photos. ${publicNote}`}>
          <button className="btn btn-primary" onClick={() => open(null)}><Plus size={16} /> {addLabel}</button>
        </Empty>
      ) : (
        <div className="grid grid-3">
          {items.map((item) => {
            const c = card(item);
            return (
              <article key={item.id} className="card fade-up" style={{ overflow: "hidden", display: "flex", flexDirection: "column", opacity: item.status === "active" ? 1 : 0.75 }}>
                <div style={{ position: "relative" }}>
                  <Cover photos={coverFirst(item.photos)} height={170} alt={c.title} onOpen={() => setGallery({ photos: coverFirst(item.photos), title: c.title })} fallback={<div style={{ height: 170 }}>{art(item)}</div>} />
                  <span className={`badge ${item.status === "active" ? "badge-solid" : item.status === "sold" ? "badge-rose" : "badge-navy"}`} style={{ position: "absolute", top: 10, left: 10 }}>
                    {item.status === "active" ? "Live" : item.status === "sold" ? "Sold" : "Hidden"}
                  </span>
                </div>
                <div className="stack" style={{ padding: 16, gap: 6, flex: 1 }}>
                  <strong>{c.title}</strong>
                  {c.lines.filter(Boolean).map((l, i) => <span key={i} className="muted small">{l}</span>)}
                  {rooms && (roomsOf(item.photos).length ? <span className="badge" style={{ alignSelf: "flex-start" }}>Walkthrough: {roomsOf(item.photos).length} rooms</span> : <span className="muted tiny">No room photos yet. Edit to add a walkthrough.</span>)}
                  {c.price && <span className="price">{c.price}</span>}
                  <div className="row wrap" style={{ marginTop: "auto", paddingTop: 8, gap: 6 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => open(item)} id={`edit-${item.id}`}><Pencil size={14} /> Edit</button>
                    {extraActions?.(item, reload)}
                    {statuses.includes("sold") && item.status !== "sold" && (
                      <button className="btn btn-outline btn-sm" onClick={() => setStatus(item, "sold")}>Mark sold</button>
                    )}
                    {item.status === "active" ? (
                      <button className="btn btn-ghost btn-sm" onClick={() => setStatus(item, "hidden")}><EyeOff size={14} /> Hide</button>
                    ) : (
                      <button className="btn btn-ghost btn-sm" onClick={() => setStatus(item, "active")}><Eye size={14} /> Show</button>
                    )}
                    <button
                      className="icon-btn"
                      style={{ marginLeft: "auto" }}
                      aria-label={`Delete ${noun}`}
                      onClick={async () => {
                        if (!window.confirm(`Delete “${c.title}” and its photos? This can't be undone.`)) return;
                        await remove(item.id);
                        toast(`${noun} deleted`);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?._id ? `Edit ${noun.toLowerCase()}` : addLabel} width={680}>
        {form && (
          <form className="stack" onSubmit={submit} noValidate>
            <FormFields fields={fields} form={form} setForm={setForm} />
            <PhotoPicker
              id={`${kind}-photos`}
              files={files}
              onFiles={setFiles}
              label={rooms ? "Cover photos (outside, overview)" : "Photos"}
              existing={(form._photos || []).filter((p) => !p.room)}
              onRemoveExisting={dropPhoto}
            />
            {rooms && <RoomPhotos existing={(form._photos || []).filter((p) => p.room)} onRemoveExisting={dropPhoto} rows={roomRows} onRows={setRoomRows} />}
            {formError && <p className="small" style={{ color: "var(--rose)" }}>{formError}</p>}
            <button className="btn btn-primary btn-lg" disabled={busy} id={`save-${kind}`}>
              {busy ? <span className="spinner" /> : form._id ? "Save changes" : addLabel}
            </button>
          </form>
        )}
      </Modal>
      <Gallery photos={gallery?.photos} title={gallery?.title} onClose={() => setGallery(null)} />
    </>
  );
}

export function FormFields({ fields, form, setForm }) {
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
      {fields.map((f) => {
        const id = `f-${f.key}`;
        const style = f.full || f.type === "textarea" || f.type === "variants" ? { gridColumn: "1 / -1" } : undefined;
        if (f.type === "checkbox")
          return (
            <label key={f.key} className="row small" style={{ ...style, cursor: "pointer" }}>
              <input id={id} type="checkbox" checked={!!form[f.key]} onChange={(e) => set(f.key, e.target.checked)} /> {f.label}
            </label>
          );
        if (f.type === "variants") return <Variants key={f.key} f={f} value={form[f.key] || []} onChange={(v) => set(f.key, v)} style={style} />;
        if (f.type === "pin")
          return <PinPicker key={f.key} value={form[f.key]} touched={form._pinTouched} onChange={(v) => setForm((x) => ({ ...x, [f.key]: v, _pinTouched: true }))} />;
        return (
          <div className="field" key={f.key} style={style}>
            <label className="label" htmlFor={id}>{f.label}{f.required ? " *" : ""}</label>
            {f.type === "textarea" ? (
              <textarea id={id} className="textarea" value={form[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} maxLength={2000} />
            ) : f.type === "select" || f.type === "locality" ? (
              <select id={id} className="select" value={form[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)}>
                {(f.type === "locality" ? LOCALITIES.map((l) => [l.slug, l.name]) : f.options.map((o) => (Array.isArray(o) ? o : [o, o]))).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            ) : (
              <input id={id} className="input" type={f.type === "number" ? "number" : "text"} min={f.type === "number" ? 0 : undefined} value={form[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} placeholder={f.type === "list" ? f.placeholder || "Comma separated" : f.placeholder} />
            )}
            {f.hint && <span className="hint">{f.hint}</span>}
          </div>
        );
      })}
    </div>
  );
}

function Variants({ f, value, onChange, style }) {
  const rows = value.length ? value : [{ label: "", price: "" }];
  const update = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="field" style={style}>
      <span className="label">{f.label}</span>
      <div className="stack" style={{ gap: 8 }}>
        {rows.map((r, i) => (
          <div key={i} className="row">
            <input className="input" placeholder={f.placeholder || "Pack, e.g. 4 L"} value={r.label} onChange={(e) => update(i, "label", e.target.value)} aria-label="Pack size" id={`variant-label-${i}`} />
            <input className="input" type="number" min="1" placeholder="Price ₹" value={r.price} onChange={(e) => update(i, "price", e.target.value)} aria-label="Price" id={`variant-price-${i}`} style={{ maxWidth: 140 }} />
            <button type="button" className="icon-btn" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label="Remove size" disabled={rows.length === 1}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => onChange([...rows, { label: "", price: "" }])}>
          <Plus size={14} /> Add another size
        </button>
      </div>
      {f.hint && <span className="hint">{f.hint}</span>}
    </div>
  );
}

function PinPicker({ value, touched, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="field" style={{ gridColumn: "1 / -1" }}>
      <span className="label">Exact location</span>
      <div className="row wrap" style={{ gap: 8 }}>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen((o) => !o)} id="pin-toggle"><MapPin size={14} /> {open ? "Hide map" : "Pin on map"}</button>
        <span className="muted tiny">{touched && value ? `Pinned at ${value.lat}, ${value.lng}` : value ? "Currently at the locality centre unless you pinned it before. Click the map to set the exact spot." : "Without a pin, it's placed at the locality centre."}</span>
      </div>
      {open && (
        <div style={{ marginTop: 8 }}>
          <MapView height={300} picked={value} center={value ? [value.lat, value.lng] : undefined} zoom={value ? 14 : 11} onPick={(lat, lng) => onChange({ lat, lng })} />
        </div>
      )}
    </div>
  );
}

function toForm(item, fields) {
  const out = {};
  fields.forEach((f) => {
    let v = item[f.key];
    if (f.type === "locality") v = v?.slug;
    if (f.type === "list") v = (v || []).join(", ");
    out[f.key] = v ?? "";
  });
  return out;
}

function toBody(form, fields) {
  const body = {};
  fields.forEach((f) => {
    let v = form[f.key];
    if (f.type === "number") v = v === "" || v == null ? null : Number(v);
    if (f.type === "variants") v = (v || []).filter((r) => r.label && r.price).map((r) => ({ label: r.label, price: Number(r.price) }));
    if (f.type === "pin" && !form._pinTouched) return;
    body[f.key] = v;
  });
  Object.keys(body).forEach((k) => body[k] === null && delete body[k]);
  return body;
}
