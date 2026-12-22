"use client";

import { Footprints, Plus, Trash2 } from "lucide-react";
import { PhotoPicker } from "@/components/ui/Photos";
import { ROOM_NAMES } from "@/lib/data/tours";

/**
 * Walkthrough photos tagged by room. `existing` = saved room photos; `rows` = [{ room, files }] still to upload.
 * Customers walk through the rooms in this order with arrows between them.
 */
export default function RoomPhotos({ existing = [], onRemoveExisting, rows, onRows }) {
  const saved = [...new Set(existing.map((p) => p.room))];
  const used = new Set([...saved, ...rows.map((r) => r.room)]);
  const nextRoom = ROOM_NAMES.find((r) => !used.has(r)) || "";
  const update = (i, patch) => onRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <div className="stack" style={{ gap: 10, padding: 14, borderRadius: 14, background: "var(--bg)", border: "1px solid var(--border)" }}>
      <div>
        <span className="label row" style={{ gap: 6 }}><Footprints size={15} /> Room photos for the walkthrough</span>
        <span className="hint">Add photos of each room (inside views). Customers walk room to room with arrows, starting from the first room.</span>
      </div>

      {saved.map((room) => (
        <div key={room} className="stack" style={{ gap: 6 }}>
          <strong className="small">{room}</strong>
          <div className="row wrap" style={{ gap: 8 }}>
            {existing.filter((p) => p.room === room).map((p) => (
              <div key={p.id} style={{ position: "relative", width: 92, height: 70, borderRadius: 10, overflow: "hidden" }}>
                <img src={p.image} alt={room} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <button type="button" className="icon-btn" onClick={() => onRemoveExisting(p)} aria-label={`Remove ${room} photo`} style={{ position: "absolute", top: 4, right: 4, width: 26, height: 26 }}>
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}

      {rows.map((r, i) => (
        <div key={i} className="stack" style={{ gap: 6, paddingTop: 8, borderTop: "1px dashed var(--border)" }}>
          <div className="row" style={{ gap: 8 }}>
            <input
              className="input"
              list="room-names"
              value={r.room}
              onChange={(e) => update(i, { room: e.target.value })}
              placeholder="Room name, e.g. Kitchen"
              aria-label="Room name"
              id={`room-name-${i}`}
              maxLength={40}
            />
            <button type="button" className="icon-btn" onClick={() => onRows(rows.filter((_, j) => j !== i))} aria-label="Remove room"><Trash2 size={15} /></button>
          </div>
          <PhotoPicker id={`room-photos-${i}`} label="" files={r.files} onFiles={(files) => update(i, { files })} max={6} />
        </div>
      ))}
      <datalist id="room-names">
        {ROOM_NAMES.map((n) => <option key={n} value={n} />)}
      </datalist>
      <button type="button" className="btn btn-outline btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => onRows([...rows, { room: nextRoom, files: [] }])} id="add-room">
        <Plus size={14} /> Add a room
      </button>
    </div>
  );
}
