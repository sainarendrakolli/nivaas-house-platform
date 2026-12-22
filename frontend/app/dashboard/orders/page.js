"use client";

import Link from "next/link";
import { CalendarCheck, Hammer, MessageSquare, Package } from "lucide-react";
import { Empty, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { ordersApi } from "@/lib/api";
import { fmtDate, inr } from "@/lib/format";

const TONE = { placed: "badge-amber", confirmed: "", dispatched: "badge-navy", delivered: "badge-solid", cancelled: "badge-rose", open: "badge-amber", accepted: "", declined: "badge-rose", done: "badge-navy" };
const BOOKINGS = ["consultation", "site_visit", "painter_visit"];

export default function OrdersAndBookings() {
  const { orders, threads, reloadOrders } = useStore();
  const toast = useToast();
  const bookings = threads.filter((t) => BOOKINGS.includes(t.kind));
  const requests = threads.filter((t) => !BOOKINGS.includes(t.kind));

  const cancel = async (o) => {
    try {
      await ordersApi.setStatus(o.id, "cancelled");
      reloadOrders();
      toast(`Order #${o.number} cancelled.`);
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <>
      <PageHeader icon={Hammer} title="Orders & bookings" subtitle="Orders from shops, visits and consultations you've booked, and your requests to partners." />
      <div className="stack" style={{ gap: 26 }}>
        <section className="stack">
          <h3 className="row"><Package size={18} /> Orders</h3>
          {orders.length === 0 ? (
            <Empty title="No orders yet" text="Paints, materials and furniture you order show up here." />
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {orders.map((o) => (
                <article key={o.id} className="card card-pad stack" style={{ gap: 8 }} id={`order-${o.number}`}>
                  <div className="row-between wrap" style={{ gap: 8 }}>
                    <div>
                      <strong>#{o.number}</strong> <span className="muted small">· {o.provider.name} · {fmtDate(o.created_at)}</span>
                    </div>
                    <div className="row" style={{ gap: 8 }}>
                      <span className={`badge ${TONE[o.status]}`}>{o.status_label}</span>
                      <strong>{inr(o.subtotal, { compact: false })}</strong>
                    </div>
                  </div>
                  <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                    {o.items.map((i, k) => (
                      <li key={k}>{i.name}{i.variant ? ` · ${i.variant}` : ""}{i.colour ? ` · ${i.colour}` : ""} × {i.qty} <span className="muted">({inr(i.total, { compact: false })})</span></li>
                    ))}
                  </ul>
                  <div className="row-between wrap muted tiny" style={{ gap: 8 }}>
                    <span>Deliver to {o.address} · Cash on delivery{o.provider.phone ? ` · Shop: ${o.provider.phone}` : ""}</span>
                    {o.status === "placed" && <button className="btn btn-outline btn-sm" onClick={() => cancel(o)}>Cancel order</button>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="stack">
          <h3 className="row"><CalendarCheck size={18} /> Bookings</h3>
          {bookings.length === 0 ? (
            <Empty title="No bookings yet" text="Designer consultations, painter visits and site visits appear here." />
          ) : (
            <div className="grid grid-3">
              {bookings.map((b) => (
                <Link key={b.id} href="/dashboard/messages" className="card card-pad card-hover stack" style={{ gap: 6 }}>
                  <div className="row-between"><strong>{b.kind_label}</strong><span className={`badge ${TONE[b.status]}`}>{b.status_label}</span></div>
                  <span className="small">{b.provider.name}</span>
                  {b.preferred_date && <span className="muted small">{fmtDate(b.preferred_date)} · {b.preferred_time}</span>}
                  {b.unread > 0 && <span className="tiny strong" style={{ color: "var(--teal-600)" }}>{b.unread} new repl{b.unread > 1 ? "ies" : "y"}</span>}
                </Link>
              ))}
            </div>
          )}
        </section>
        <section className="stack">
          <h3 className="row"><MessageSquare size={18} /> Enquiries & job requests</h3>
          {requests.length === 0 ? (
            <Empty title="Nothing sent yet" text="Messages to developers, sellers and workers appear here." />
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              {requests.map((e) => (
                <Link key={e.id} href="/dashboard/messages" className="card card-pad card-hover row-between" style={{ gap: 10 }}>
                  <span style={{ minWidth: 0 }}>
                    <strong className="small">{e.subject}</strong>
                    <span className="muted tiny" style={{ display: "block" }}>{e.kind_label} · {e.provider.name} · {fmtDate(e.created_at)}</span>
                  </span>
                  <span className="row" style={{ gap: 8 }}>
                    {e.unread > 0 && <span className="unread-dot">{e.unread}</span>}
                    <span className={`badge ${TONE[e.status]}`}>{e.status_label}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
