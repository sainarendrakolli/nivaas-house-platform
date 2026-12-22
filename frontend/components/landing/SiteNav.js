"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import Logo from "@/components/Logo";
import { homeFor, useAuth } from "@/context/AuthContext";
import s from "./landing.module.css";

const LINKS = [
  ["#paths", "Build or buy"],
  ["#roles", "For partners"],
  ["#how", "How it works"],
  ["#features", "Why Nivaas"],
];

export default function SiteNav() {
  const { user, ready } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={`${s.nav} ${scrolled ? s.navScrolled : ""}`}>
      <nav className={`container ${s.navInner}`} aria-label="Main">
        <Logo />
        <div className={`${s.navLinks} ${open ? s.navOpen : ""}`}>
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
        </div>
        <div className="row">
          {ready && user ? (
            <Link href={homeFor(user)} className="btn btn-primary" id="nav-dashboard">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost" id="nav-signin">
                Log in
              </Link>
              <Link href="/register" className="btn btn-primary" id="nav-start">
                Register
              </Link>
            </>
          )}
          <button className={`icon-btn ${s.burger}`} onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>
    </header>
  );
}
