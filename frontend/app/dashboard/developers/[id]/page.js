"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, Briefcase, Building2, CheckCircle2, Footprints, MapPin, MessageSquare, Star } from "lucide-react";
import PropertyArt from "@/components/art/PropertyArt";
import { EnquiryModal } from "@/components/dash/Modals";
import Reviews from "@/components/dash/Reviews";
import TourViewer from "@/components/tour/TourViewer";
import { photoTour } from "@/lib/data/tours";
import { Logo, PhotoStrip, WorkCard } from "@/components/dash/ProviderBits";
import { Empty, Modal, Stars, Stat } from "@/components/ui";
import { Gallery } from "@/components/ui/Photos";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { listingsApi, providersApi } from "@/lib/api";
import { km, kmLabel } from "@/lib/format";
import { locName, useNear } from "@/lib/hooks";
import { toCard } from "@/lib/providers";

export default function DeveloperProfile({ params }) {
  const { id } = use(params);
  const { build, setBuild, catalog } = useStore();
  const { locality } = useNear();
  const toast = useToast();
  const [state, setState] = useState({ d: null, works: [], loading: true, error: "" });
  const [gallery, setGallery] = useState(null);
  const [tour, setTour] = useState(null);
  const [contact, setContact] = useState(false);

  useEffect(() => {
    Promise.all([providersApi.get(id), listingsApi.list("portfolio", { provider: id }).catch(() => ({ results: [] }))])
      .then(([p, w]) => setState({ d: { ...toCard(p), centre: p.centre, status: p.status }, works: w.results, loading: false, error: "" }))
      .catch((e) => setState({ d: null, works: [], loading: false, error: e.status === 404 ? "" : e.message }));
  }, [id]);

  if (state.loading) return <div className="skeleton" style={{ height: 320 }} />;
  const d = state.d;
  if (!d) return <Empty icon={Building2} title={state.error || "Developer not found"}><Link href="/dashboard/developers" className="btn btn-primary">Back to developers</Link></Empty>;

  const portfolio = state.works;
  const forSale = catalog.properties.filter((p) => p.developer === `p:${d.id}`);
  const chosen = build.developerId === d.id;
  const dist = km(locality?.centre, d.centre);

  return (
    <div className="stack" style={{ gap: 22 }}>
      <Link href="/dashboard/developers" className="row muted small" style={{ gap: 6 }}>
        <ArrowLeft size={16} /> Back to developers
      </Link>

      {!d.verified && (
        <div className="card card-pad small" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
          This profile hasn't been verified by Nivaas yet.
        </div>
      )}

      <section className="card card-pad fade-up" style={{ background: "linear-gradient(120deg,#fff 50%,var(--teal-50))" }}>
        <div className="row wrap" style={{ gap: 18, alignItems: "flex-start" }}>
          <Logo src={d.logo} name={d.name} size={84} />
          <div style={{ flex: 1, minWidth: 240 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <h1 style={{ fontSize: 28 }}>{d.name}</h1>
              {d.verified && <span className="badge"><BadgeCheck size={13} /> Verified</span>}
              {d.rera && <span className="badge badge-navy">RERA {d.rera}</span>}
            </div>
            <div className="row wrap small muted" style={{ gap: 14, marginTop: 6 }}>
              <Stars value={d.rating} count={d.reviews ? `${d.reviews} reviews` : undefined} />
              <span className="row" style={{ gap: 4 }}><MapPin size={14} /> {locName(d.locality)} · {kmLabel(dist)}</span>
              {d.priceBand && <span>{d.priceBand}</span>}
            </div>
            {d.bio && <p style={{ marginTop: 12, maxWidth: 640 }}>{d.bio}</p>}
            <div className="row wrap" style={{ gap: 6, marginTop: 12 }}>
              {d.tags.map((t) => <span key={t} className="tag">{t}</span>)}
            </div>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <button
              className={`btn ${chosen ? "btn-outline" : "btn-primary"}`}
              onClick={() => {
                setBuild({ developerId: chosen ? null : d.id, developerName: chosen ? null : d.name });
                toast(chosen ? "Developer removed from your plan" : `${d.name} added to your build plan`);
              }}
              id="select-developer"
            >
              {chosen ? <><CheckCircle2 size={16} /> Selected for my build</> : "Select for my build"}
            </button>
            <button className="btn btn-outline" onClick={() => setContact(true)}>
              <MessageSquare size={16} /> Send enquiry
            </button>
          </div>
        </div>
        {d.photos.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <PhotoStrip photos={d.photos} max={6} height={110} onOpen={(i) => setGallery({ photos: d.photos, start: i, title: d.name })} />
          </div>
        )}
      </section>

      <div className="grid grid-4">
        <Stat icon={Briefcase} value={d.years ? `${d.years}+` : "New"} label="Years building" />
        <Stat icon={Building2} value={d.projects || portfolio.length} label="Projects delivered" />
        <Stat icon={Star} value={d.rating ? d.rating.toFixed(1) : "New"} label="Average rating" tone="#f59e0b" />
        <Stat icon={Footprints} value={portfolio.length} label="Past works" tone="#1e3a5c" />
      </div>

      <section className="stack">
        <h2 style={{ fontSize: 22 }}>Previous work</h2>
        <p className="muted small" style={{ marginTop: -8 }}>Walk through every room of homes this developer has handed over.</p>
        {portfolio.length === 0 ? (
          <Empty icon={Building2} title="No past work yet" text="This developer hasn't added portfolio projects." />
        ) : (
          <div className="grid grid-3">
            {portfolio.map((w) => (
              <WorkCard key={w.id} work={w} onTour={setTour} onPhotos={(x) => setGallery({ photos: x.photos, start: 0, title: x.title })} />
            ))}
          </div>
        )}
      </section>

      {forSale.length > 0 && (
        <section className="stack">
          <h2 style={{ fontSize: 22 }}>Homes for sale</h2>
          <div className="grid grid-3">
            {forSale.map((h) => (
              <Link key={h.id} href={`/dashboard/homes/${h.id}`} className="card card-hover" style={{ overflow: "hidden" }}>
                {h.photos?.length ? <img src={h.photos[0].image} alt={h.title} style={{ width: "100%", height: 150, objectFit: "cover", display: "block" }} /> : <PropertyArt kind={h.kind} seed={h.id} height={150} />}
                <div className="stack" style={{ padding: 14, gap: 4 }}>
                  <strong>{h.title}</strong>
                  <span className="muted small">{h.kind} · {locName(h.locality)} · {h.possession}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Reviews slug={d.id} name={d.name} />

      <Modal open={!!tour} onClose={() => setTour(null)} title={tour?.title} subtitle={tour && `${tour.kind} by ${d.name} · ${locName(tour.locality?.slug || tour.locality)}`} width={980}>
        {tour && <TourViewer tour={photoTour(tour.id, tour.photos)} title={tour.title} />}
      </Modal>
      <Gallery photos={gallery?.photos} start={gallery?.start || 0} title={gallery?.title} onClose={() => setGallery(null)} />
      <EnquiryModal open={contact} onClose={() => setContact(false)} to={{ ...d, type: "developer" }} subject="Enquiry about building my home" defaultMessage="Hi, I'd like a quote for building my home." />
    </div>
  );
}
