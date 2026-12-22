"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, CalendarCheck, MapPin, MessageSquare, Palette, Phone } from "lucide-react";
import { BookingModal, EnquiryModal } from "@/components/dash/Modals";
import { Logo, PhotoStrip, WorkCard } from "@/components/dash/ProviderBits";
import Reviews from "@/components/dash/Reviews";
import TourViewer from "@/components/tour/TourViewer";
import { Empty, Modal, Stars } from "@/components/ui";
import { photoTour } from "@/lib/data/tours";
import { Gallery } from "@/components/ui/Photos";
import { listingsApi, providersApi } from "@/lib/api";
import { inr, kmLabel, km } from "@/lib/format";
import { locName, useNear } from "@/lib/hooks";
import { toCard } from "@/lib/providers";

export default function StudioProfile({ params }) {
  const { id } = use(params);
  const { locality } = useNear();
  const [state, setState] = useState({ d: null, works: [], loading: true, error: "" });
  const [gallery, setGallery] = useState(null);
  const [book, setBook] = useState(false);
  const [contact, setContact] = useState(false);
  const [tour, setTour] = useState(null);

  useEffect(() => {
    Promise.all([providersApi.get(id), listingsApi.list("portfolio", { provider: id }).catch(() => ({ results: [] }))])
      .then(([p, w]) => setState({ d: { ...toCard(p), centre: p.centre }, works: w.results, loading: false, error: "" }))
      .catch((e) => setState({ d: null, works: [], loading: false, error: e.status === 404 ? "" : e.message }));
  }, [id]);

  if (state.loading) return <div className="skeleton" style={{ height: 320 }} />;
  const d = state.d;
  if (!d) return <Empty icon={Palette} title={state.error || "Studio not found"}><Link href="/dashboard/interiors" className="btn btn-primary">Back to interiors</Link></Empty>;

  return (
    <div className="stack" style={{ gap: 22 }}>
      <Link href="/dashboard/interiors" className="row muted small" style={{ gap: 6 }}>
        <ArrowLeft size={16} /> Back to interiors
      </Link>

      <section className="card card-pad fade-up" style={{ background: "linear-gradient(120deg,#fff 50%,#f5f3ff)" }}>
        <div className="row wrap" style={{ gap: 18, alignItems: "flex-start" }}>
          <Logo src={d.logo} name={d.name} size={84} />
          <div style={{ flex: 1, minWidth: 240 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <h1 style={{ fontSize: 28 }}>{d.name}</h1>
              {d.verified && <span className="badge"><BadgeCheck size={13} /> Verified</span>}
              {d.style && <span className="badge badge-violet">{d.style}</span>}
            </div>
            <div className="row wrap small muted" style={{ gap: 14, marginTop: 6 }}>
              <Stars value={d.rating} count={d.reviews ? `${d.reviews} reviews` : undefined} />
              <span className="row" style={{ gap: 4 }}><MapPin size={14} /> {locName(d.locality)} · {kmLabel(km(locality?.centre, d.centre))}</span>
              {d.years ? <span>{d.years}+ years</span> : null}
              {d.phone && <span className="row" style={{ gap: 4 }}><Phone size={14} /> {d.phone}</span>}
            </div>
            {d.bio && <p style={{ marginTop: 12, maxWidth: 640 }}>{d.bio}</p>}
            <div className="row wrap small" style={{ gap: 14, marginTop: 10 }}>
              {d.priceFrom ? <span>From <strong>{inr(d.priceFrom, { compact: false })}</strong>/sq ft</span> : null}
              {d.fee != null && <span>{+d.fee ? `Consultation ${inr(+d.fee, { compact: false })}` : "Free consultation"}</span>}
            </div>
            {d.services.length > 0 && (
              <div className="row wrap" style={{ gap: 6, marginTop: 12 }}>
                {d.services.map((t) => <span key={t} className="tag">{t}</span>)}
              </div>
            )}
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <button className="btn btn-primary" onClick={() => setBook(true)} id="book-studio"><CalendarCheck size={16} /> Book consultation</button>
            <button className="btn btn-outline" onClick={() => setContact(true)}><MessageSquare size={16} /> Send enquiry</button>
          </div>
        </div>
        {d.photos.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <PhotoStrip photos={d.photos} max={6} height={110} onOpen={(i) => setGallery({ photos: d.photos, start: i, title: d.name })} />
          </div>
        )}
      </section>

      <section className="stack">
        <h2 style={{ fontSize: 22 }}>Portfolio</h2>
        {state.works.length === 0 ? (
          <Empty icon={Palette} title="No projects yet" text="This studio hasn't added portfolio projects." />
        ) : (
          <div className="grid grid-3">
            {state.works.map((w) => (
              <WorkCard key={w.id} work={w} onTour={setTour} onPhotos={(x) => setGallery({ photos: x.photos, start: 0, title: x.title })} />
            ))}
          </div>
        )}
      </section>

      <Reviews slug={d.id} name={d.name} />

      <Gallery photos={gallery?.photos} start={gallery?.start || 0} title={gallery?.title} onClose={() => setGallery(null)} />
      <Modal open={!!tour} onClose={() => setTour(null)} title={tour?.title} subtitle={tour && `${tour.kind} by ${d.name}`} width={980}>
        {tour && <TourViewer tour={photoTour(tour.id, tour.photos)} title={tour.title} />}
      </Modal>
      <BookingModal open={book} onClose={() => setBook(false)} provider={d} kind="Consultation" note={d.style} />
      <EnquiryModal open={contact} onClose={() => setContact(false)} to={{ ...d, type: "interior" }} subject="Interior design enquiry" defaultMessage="Hi, I'd like a quote for the interiors of my home." />
    </div>
  );
}
