"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { Avatar, Stars } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { providersApi } from "@/lib/api";
import { fmtDate } from "@/lib/format";

/** Public reviews of a partner, plus a form for customers who've engaged with them. */
export default function Reviews({ slug, name }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => providersApi.reviews(slug).then(setData).catch(() => setData({ results: [], can_review: false }));
  useEffect(() => {
    load();
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await providersApi.review(slug, form);
      toast("Thanks! Your review is live.");
      setForm(null);
      load();
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <div className="skeleton" style={{ height: 90 }} />;
  const avg = data.results.length ? data.results.reduce((s, r) => s + r.rating, 0) / data.results.length : 0;

  return (
    <section className="stack">
      <div className="row-between wrap" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 22 }}>Reviews {data.count ? <span className="muted" style={{ fontSize: 15 }}>· {avg.toFixed(1)} ★ from {data.count}</span> : null}</h2>
        {data.can_review && !form && (
          <button className="btn btn-outline btn-sm" onClick={() => setForm({ rating: data.my_review?.rating || 5, body: data.my_review?.body || "" })} id="write-review">
            <Star size={14} /> {data.my_review ? "Edit your review" : "Write a review"}
          </button>
        )}
      </div>
      {form && (
        <form className="card card-pad stack" onSubmit={submit}>
          <div className="row" style={{ gap: 4 }} role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={form.rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setForm({ ...form, rating: n })} style={{ background: "none", border: 0, padding: 2, cursor: "pointer", color: n <= form.rating ? "var(--amber)" : "var(--border-strong)" }}>
                <Star size={26} fill="currentColor" />
              </button>
            ))}
          </div>
          <textarea className="textarea" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} maxLength={2000} placeholder={`How was working with ${name}?`} aria-label="Review" id="review-body" />
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-primary btn-sm" disabled={busy} id="review-submit">{busy ? "Posting…" : "Post review"}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}
      {data.results.length === 0 ? (
        <p className="muted small">No reviews yet.{!data.can_review ? " You can review a partner after you've sent them an enquiry, booking or order." : ""}</p>
      ) : (
        <div className="grid grid-2">
          {data.results.map((r) => (
            <article key={r.id} className="card card-pad stack" style={{ gap: 6 }}>
              <div className="row" style={{ gap: 10 }}>
                <Avatar name={r.author_name} size={36} />
                <div>
                  <strong className="small">{r.author_name}</strong>
                  <div className="muted tiny">{fmtDate(r.created_at)}</div>
                </div>
                <span style={{ marginLeft: "auto" }}><Stars value={r.rating} /></span>
              </div>
              {r.body && <p className="small" style={{ margin: 0 }}>{r.body}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
