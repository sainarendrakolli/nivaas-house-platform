"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPin, Phone, Receipt } from "lucide-react";
import { Empty, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { ordersApi } from "@/lib/api";
import { fmtDate, inr } from "@/lib/format";

const TONE = { placed: "badge-amber", confirmed: "", dispatched: "badge-navy", delivered: "badge-solid", cancelled: "badge-rose" };
const NEXT = { placed: [["confirmed", "Confirm"], ["cancelled", "Cancel"]], confirmed: [["dispatched", "Out for delivery"], ["cancelled", "Cancel"]], dispatched: [["delivered", "Mark delivered"]] };

export default function ShopOrders() {
  const toast = useToast();
  const { reloadUnread } = useStore();
  const [tab, setTab] = useState("");
  const [list, setList] = useState(null);
  const load = useCallback(() => ordersApi.shop(tab).then((r) => setList(r.results)).catch(() => setList([])), [tab]);
  useEffect(() => {
    load();
  }, [load]);

  const move = async (o, status) => {
    try {
      await ordersApi.setStatus(o.id, status);
      toast(`Order #${o.number}: ${status}. The customer is emailed.`);
      load();
      reloadUnread();
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <>
      <PageHeader icon={Receipt} title="Orders" subtitle="Orders from customers. Cash on delivery. Move each one along so the customer knows where it is." />
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        {[["", "All"], ["placed", "New"], ["confirmed", "Confirmed"], ["dispatched", "Out for delivery"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]].map(([k, l]) => (
          <button key={k} className={`chip ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {list === null ? (
        <div className="skeleton" style={{ height: 160 }} />
      ) : list.length === 0 ? (
        <Empty icon={Receipt} title="No orders here" text="When customers order your products, they appear here and you get an email." />
      ) : (
        <div className="stack">
          {list.map((o) => (
            <article key={o.id} className="card card-pad stack" style={{ gap: 8 }} id={`shop-order-${o.number}`}>
              <div className="row-between wrap" style={{ gap: 8 }}>
                <div><strong>#{o.number}</strong> <span className="muted small">· {o.customer_name} · {fmtDate(o.created_at)}</span></div>
                <div className="row" style={{ gap: 8 }}><span className={`badge ${TONE[o.status]}`}>{o.status_label}</span><strong>{inr(o.subtotal, { compact: false })}</strong></div>
              </div>
              <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {o.items.map((i, k) => <li key={k}>{i.name}{i.variant ? ` · ${i.variant}` : ""}{i.colour ? ` · ${i.colour}` : ""} × {i.qty} <span className="muted">({inr(i.total, { compact: false })})</span></li>)}
              </ul>
              <div className="row wrap muted small" style={{ gap: 14 }}>
                <span className="row" style={{ gap: 4 }}><MapPin size={13} /> {o.address}</span>
                <a className="row link" style={{ gap: 4 }} href={`tel:${o.phone}`}><Phone size={13} /> {o.phone}</a>
                {o.note && <span>Note: {o.note}</span>}
              </div>
              {NEXT[o.status] && (
                <div className="row" style={{ gap: 6 }}>
                  {NEXT[o.status].map(([s, l]) => (
                    <button key={s} className={`btn btn-sm ${s === "cancelled" ? "btn-outline" : "btn-primary"}`} onClick={() => move(o, s)}>{l}</button>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
