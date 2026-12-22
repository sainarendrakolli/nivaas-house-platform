"use client";

import { useState } from "react";
import { Minus, PackageCheck, Plus, ShoppingCart, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { useStore } from "@/context/StoreContext";
import { useToast } from "@/components/ui/Toast";
import { inr } from "@/lib/format";
import s from "./dash.module.css";

export default function CartDrawer({ open, onClose }) {
  const { cart, setQty, placeOrder } = useStore();
  const { locality } = useLocation();
  const toast = useToast();
  const [address, setAddress] = useState("");
  const { user } = useAuth();
  const [phone, setPhone] = useState(user?.phone || "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = cart.reduce((t, c) => t + c.price * c.qty, 0);
  const shops = new Set(cart.map((c) => c.shop).filter(Boolean)).size;

  if (!open) return null;

  const order = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const made = await placeOrder({ address: `${address}, ${locality?.name || ""}, Hyderabad`, phone, note });
      toast(made.length > 1 ? `${made.length} orders placed, one per shop. Track them in Orders & bookings.` : `Order #${made[0].number} placed. The shop will confirm soon.`);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={s.drawerWrap} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={s.drawer} aria-label="Cart">
        <div className="row-between">
          <h3 className="row">
            <ShoppingCart size={20} /> Your cart
          </h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close cart">
            <X size={16} />
          </button>
        </div>
        {cart.length === 0 ? (
          <div className="stack" style={{ alignItems: "center", textAlign: "center", padding: "40px 0" }}>
            <PackageCheck size={40} strokeWidth={1.5} className="muted" />
            <p className="muted">Your cart is empty. Add paints, materials or furniture to order them here.</p>
          </div>
        ) : (
          <>
            <ul className={s.cartList}>
              {cart.map((c) => (
                <li key={c.key}>
                  <span className={s.cartSwatch} style={{ background: c.color || "var(--teal-50)" }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="strong small">{c.name}</div>
                    <div className="muted tiny">{c.meta}</div>
                    <div className="price small">{inr(c.price * c.qty, { compact: false })}</div>
                  </div>
                  <div className={s.qty}>
                    <button onClick={() => setQty(c.key, c.qty - 1)} aria-label="Decrease">
                      <Minus size={14} />
                    </button>
                    <span>{c.qty}</span>
                    <button onClick={() => setQty(c.key, c.qty + 1)} aria-label="Increase">
                      <Plus size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <form className="stack" onSubmit={order}>
              <div className="row-between">
                <span className="muted">Total</span>
                <span className="price" style={{ fontSize: 22 }}>{inr(total, { compact: false })}</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="cart-address">Delivery address{locality ? ` in ${locality.name}` : ""}</label>
                <input id="cart-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / plot no., street" required />
              </div>
              <div className="field">
                <label className="label" htmlFor="cart-phone">Phone</label>
                <input id="cart-phone" className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </div>
              <div className="field">
                <label className="label" htmlFor="cart-note">Note for the shop (optional)</label>
                <input id="cart-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Deliver after 5 pm" />
              </div>
              <p className="muted tiny">Cash on delivery.{shops > 1 ? ` Items from ${shops} shops become ${shops} separate orders.` : ""} Prices are confirmed by the shop's current list.</p>
              {error && <p className="error-text small">{error}</p>}
              <button className="btn btn-primary btn-lg" id="cart-checkout" disabled={busy}>{busy ? "Placing…" : "Place order"}</button>
            </form>
          </>
        )}
      </aside>
    </div>
  );
}
