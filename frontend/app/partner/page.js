"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, Briefcase, Building2, CalendarCheck, Camera, CheckCircle2, ClipboardList, Clock, Footprints, Images, IndianRupee, Inbox, Map as MapIcon, Package, Plus, Star, UserRound, Users, XCircle } from "lucide-react";
import { PageHeader, Stat } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import { typeLabel } from "@/lib/accountTypes";
import { daysAgo } from "@/lib/format";
import { listingsApi, ordersApi, providersApi, requirementsApi, threadsApi } from "@/lib/api";
import { useMyProvider, useProviders } from "@/lib/providers";

export default function PartnerHome() {
  const { user } = useAuth();
  const type = user.account_type;
  const { unread } = useStore();
  const toast = useToast();
  const { provider, loading, setProvider } = useMyProvider();
  const { count: devCount } = useProviders({ group: "developer" }, { skip: type !== "organization" });
  const available = !!provider?.is_available;
  const [counts, setCounts] = useState({});
  const [incoming, setIncoming] = useState([]);
  const [extra, setExtra] = useState({ orders: [], reqs: [] });

  useEffect(() => {
    threadsApi.list({ box: "inbox" }).then((r) => setIncoming(r.results)).catch(() => {});
    if (type === "shop") ordersApi.shop().then((r) => setExtra((e) => ({ ...e, orders: r.results }))).catch(() => {});
    if (type === "organization" || type === "developer") requirementsApi.mine().then((r) => setExtra((e) => ({ ...e, reqs: r.results }))).catch(() => {});
  }, [type]);
  const pending = incoming.filter((t) => t.status === "open").length;

  useEffect(() => {
    const kinds = { developer: ["listings", "portfolio", "lands"], interior: ["portfolio"], shop: ["products"], land_seller: ["lands"] }[type] || [];
    Promise.all(kinds.map((k) => listingsApi.mine(k).then((r) => [k, r.results]).catch(() => [k, []]))).then((pairs) => setCounts(Object.fromEntries(pairs)));
  }, [type]);
  const n = (k, live) => (counts[k] ? counts[k].filter((x) => !live || x.status === "active").length : "…");
  const photos = provider ? (provider.photos?.length || 0) + Object.values(counts).flat().reduce((t, x) => t + (x.photos?.length || 0), 0) : 0;

  const stats = {
    developer: [
      [Building2, n("listings", true), "Homes for sale (live)"],
      [Footprints, n("portfolio"), "Past works"],
      [MapIcon, n("lands", true), "Lands for sale (live)"],
      [Inbox, pending, "Enquiries waiting"],
    ],
    interior: [
      [Images, n("portfolio"), "Portfolio projects"],
      [Camera, photos, "Photos uploaded"],
      [CalendarCheck, pending, "Requests waiting"],
      [Star, provider?.rating ? provider.rating.toFixed(1) : "New", "Rating"],
    ],
    land_seller: [
      [MapIcon, n("lands", true), "Lands live"],
      [CheckCircle2, counts.lands ? counts.lands.filter((x) => x.status === "sold").length : "…", "Sold"],
      [Camera, photos, "Photos uploaded"],
      [Inbox, pending, "Buyer enquiries waiting"],
    ],
    worker: [
      [Briefcase, incoming.filter((t) => ["accepted", "done"].includes(t.status)).length, "Jobs accepted"],
      [Clock, pending, "Pending requests"],
      [IndianRupee, provider?.attributes?.daily_rate ? `₹${provider.attributes.daily_rate}` : "—", "Daily rate"],
      [Star, provider?.rating ? provider.rating.toFixed(1) : "New", "Rating"],
    ],
    shop: [
      [Package, n("products", true), "Products live"],
      [ClipboardList, unread.new_orders, "New orders"],
      [CalendarCheck, pending, "Requests waiting"],
      [Star, provider?.rating ? provider.rating.toFixed(1) : "New", "Rating"],
    ],
    organization: [
      [ClipboardList, extra.reqs.filter((r) => r.status === "open").length, "Open projects"],
      [Inbox, extra.reqs.reduce((t, r) => t + r.proposals_count, 0), "Proposals received"],
      [Users, devCount, "Developers on platform"],
      [CheckCircle2, extra.reqs.filter((r) => r.status === "closed").length, "Closed projects"],
    ],
  }[type] || [];

  const actions = {
    developer: [["/partner/portfolio", "Add past work", Footprints], ["/partner/listings", "Add a home for sale", Building2], ["/partner/lands", "Add land for sale", MapIcon], ["/partner/requirements", "Hire workers", ClipboardList]],
    interior: [["/partner/portfolio", "Add a portfolio project", Images], ["/partner/profile", "Add logo & studio photos", Camera], ["/partner/inbox", "See consultation requests", Inbox]],
    shop: [["/partner/products", "Add a product", Package], ["/partner/orders", "See orders", ClipboardList], ["/partner/profile", "Add logo & shop photos", Camera], ["/partner/inbox", "See visit requests", Inbox]],
    land_seller: [["/partner/lands", "Add land for sale", MapIcon], ["/partner/profile", "Update seller profile", UserRound], ["/partner/inbox", "See buyer enquiries", Inbox]],
    worker: [["/partner/profile", "Update rate & trade", Briefcase], ["/partner/inbox", "See job requests", Inbox], ["/partner/opportunities", "Find site work", ClipboardList]],
    organization: [["/partner/requirements", "Post a project", Plus], ["/partner/profile", "Update company profile", UserRound], ["/partner/team", "Add your team", Users]],
  }[type] || [];

  return (
    <>
      <PageHeader title={`${provider?.display_name || typeLabel(type)}`} subtitle={`${typeLabel(type)} dashboard · Welcome, ${user.name || user.email}.`}>
        {actions.slice(0, 1).map(([href, label, I]) => (
          <Link key={href} href={href} className="btn btn-primary"><I size={16} /> {label}</Link>
        ))}
      </PageHeader>

      {!loading && (provider?.status !== "approved" || provider.missing?.length > 0) && (
        <Link href="/partner/profile" className="card card-pad row fade-up" style={{ gap: 14, marginBottom: 18, background: "#fffbeb", borderColor: "#fde68a" }} id="complete-profile">
          <AlertCircle size={22} style={{ color: "#b45309" }} />
          <div style={{ flex: 1 }}>
            <strong>
              {!provider ? "Create your profile" : provider.status === "pending" ? "Your profile is under review" : provider.status === "rejected" ? "Your profile needs changes" : provider.status === "approved" ? "Complete your profile" : "Submit your profile for verification"}
            </strong>
            <p className="muted small">
              {provider?.status === "pending"
                ? "We'll email you as soon as it's approved."
                : provider?.status === "rejected"
                ? provider.rejection_reason
                : "Add your details, logo and photos so customers trust you and get in touch."}
            </p>
          </div>
          <ArrowRight size={18} />
        </Link>
      )}

      {type === "worker" && provider && (
        <div className="card card-pad row-between fade-up" style={{ marginBottom: 18 }}>
          <div className="row" style={{ gap: 14 }}>
            <span className="icon-btn" style={{ width: 44, height: 44, background: available ? "var(--teal-50)" : "var(--muted)", color: available ? "var(--teal)" : "var(--muted-fg)", border: "none" }}>
              {available ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
            </span>
            <div>
              <strong>{available ? "You are available for work" : "You are currently unavailable"}</strong>
              <p className="muted small">{available ? "Developers and home owners nearby can send you job requests." : "Turn this on to start receiving job offers."}</p>
            </div>
          </div>
          <button
            role="switch"
            aria-checked={available}
            aria-label="Availability"
            id="availability-toggle"
            onClick={async () => {
              const r = await providersApi.setAvailable(!available);
              setProvider({ ...provider, is_available: r.is_available });
              toast(r.is_available ? "You're now available for work" : "You're now unavailable");
            }}
            style={{ width: 52, height: 30, borderRadius: 99, border: "none", cursor: "pointer", background: available ? "var(--teal)" : "#d6d2c8", position: "relative", transition: "background .2s" }}
          >
            <span style={{ position: "absolute", top: 3, left: available ? 25 : 3, width: 24, height: 24, borderRadius: "50%", background: "#fff", transition: "left .2s var(--ease)", boxShadow: "0 1px 3px rgba(0,0,0,.2)" }} />
          </button>
        </div>
      )}

      <div className="grid grid-4" style={{ marginBottom: 22 }}>
        {stats.map(([I, v, l]) => (
          <Stat key={l} icon={I} value={v} label={l} />
        ))}
      </div>

      <div className="grid grid-2">
        <section className="card card-pad stack">
          <div className="row-between">
            <h3>{type === "worker" ? "Recent job requests" : type === "organization" ? "Latest proposals" : "Latest enquiries"}</h3>
            <Link href="/partner/inbox" className="btn btn-ghost btn-sm">View all</Link>
          </div>
          {incoming.length === 0 && <p className="muted small" style={{ paddingTop: 8, borderTop: "1px solid var(--border)" }}>Nothing yet. Customer {type === "worker" ? "job requests" : "enquiries"} will show up here.</p>}
          {incoming.slice(0, 4).map((m) => (
            <Link key={m.id} href="/partner/inbox" className="row-between" style={{ padding: "12px 0", borderTop: "1px solid var(--border)", alignItems: "flex-start", gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <strong className="small">{m.subject}</strong>
                <div className="muted tiny">{m.customer_name} · {m.kind_label} · {daysAgo(Math.floor((Date.now() - new Date(m.created_at)) / 864e5))}</div>
              </div>
              <span className="row" style={{ gap: 6 }}>
                {m.unread > 0 && <span className="unread-dot">{m.unread}</span>}
                <span className={`badge ${m.status === "open" ? "badge-amber" : m.status === "declined" || m.status === "cancelled" ? "badge-rose" : ""}`}>{m.status_label}</span>
              </span>
            </Link>
          ))}
        </section>
        <section className="card card-pad stack">
          <h3>Quick actions</h3>
          {actions.map(([href, label, I]) => (
            <Link key={href} href={href} className="row-between" style={{ padding: 14, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg)" }}>
              <span className="row"><I size={18} style={{ color: "var(--teal)" }} /> {label}</span>
              <ArrowRight size={16} className="muted" />
            </Link>
          ))}
        </section>
      </div>
    </>
  );
}
