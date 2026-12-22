"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Heart, LogOut, Menu, ShoppingCart, X } from "lucide-react";
import LocalityPicker from "@/components/LocalityPicker";
import Logo from "@/components/Logo";
import { Avatar } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import CartDrawer from "./CartDrawer";
import s from "./dash.module.css";

export default function DashShell({ groups, home, children, footerLink, partner = false, badge }) {
  const path = usePathname();
  const { user, logout } = useAuth();
  const { cart, wishlist } = useStore();
  const [open, setOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => setOpen(false), [path]);

  const isActive = (href) => (href === home ? path === href : path === href || path.startsWith(`${href}/`));
  const cartCount = cart.reduce((n, c) => n + c.qty, 0);

  return (
    <div className={s.shell}>
      <aside className={`${s.side} ${open ? s.sideOpen : ""}`} aria-label="Dashboard navigation">
        <div className={s.sideHead}>
          <Logo href={home} size={34} />
          <button className={`icon-btn ${s.closeSide}`} onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>
        <nav className={s.nav}>
          {groups.map((g) => (
            <div key={g.title} className={s.group}>
              <p className={s.groupTitle}>{g.title}</p>
              {g.items.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  id={`nav-${it.href.split("/").filter(Boolean).join("-")}`}
                  className={`${s.link} ${isActive(it.href) ? s.active : ""}`}
                >
                  <it.icon size={18} />
                  <span>{it.label}</span>
                  {it.badge ? <span className={it.alert ? "unread-dot" : s.count} style={it.alert ? { marginLeft: "auto" } : undefined}>{it.badge}</span> : null}
                  {it.soon && <span className={s.soon}>Soon</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className={s.sideFoot}>
          {footerLink}
          <div className={s.me}>
            <Avatar name={user?.name || user?.email} size={36} />
            <div style={{ minWidth: 0 }}>
              <div className={s.meName}>{user?.name || "You"}</div>
              <div className={s.meMail}>{user?.email}</div>
            </div>
          </div>
          <button
            className={s.link}
            onClick={() => logout("/")}
            id="nav-signout"
          >
            <LogOut size={18} /> <span>Sign out</span>
          </button>
        </div>
      </aside>
      {open && <div className={s.scrim} onClick={() => setOpen(false)} />}

      <div className={s.main}>
        <header className={s.top}>
          <button className={`icon-btn ${s.burger}`} onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          {partner ? badge : <LocalityPicker compact />}
          {!partner && (
          <div className="row" style={{ marginLeft: "auto" }}>
            <Link href="/dashboard/wishlist" className={`icon-btn ${s.topBtn}`} aria-label="Wishlist" id="top-wishlist">
              <Heart size={17} />
              {wishlist.length > 0 && <span className={s.bubble}>{wishlist.length}</span>}
            </Link>
            <button className={`icon-btn ${s.topBtn}`} onClick={() => setCartOpen(true)} aria-label="Cart" id="top-cart">
              <ShoppingCart size={17} />
              {cartCount > 0 && <span className={s.bubble}>{cartCount}</span>}
            </button>
          </div>
          )}
        </header>
        <main id="main" className={s.content}>
          {children}
        </main>
      </div>
      {!partner && <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />}
    </div>
  );
}
