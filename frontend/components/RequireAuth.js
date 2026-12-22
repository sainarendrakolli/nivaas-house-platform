"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { homeFor, isPartner, useAuth } from "@/context/AuthContext";

/**
 * area="customer": general users (and staff admins). Partners are sent to their own portal.
 * area="partner": developers, interiors, shops, land sellers, workers, organizations. General users are sent to /dashboard.
 */
export default function RequireAuth({ area = "customer", children }) {
  const { user, ready, leaving } = useAuth();
  const router = useRouter();
  const path = usePathname();

  const allowed = !!user && (area === "partner" ? isPartner(user) : !isPartner(user));

  useEffect(() => {
    if (!ready || leaving) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(path)}`);
    else if (!allowed) router.replace(homeFor(user));
  }, [ready, user, allowed, path, router, leaving]);

  if (!ready || !allowed || leaving) {
    return (
      <div style={{ display: "grid", placeItems: "center", minHeight: "100vh", color: "var(--teal)" }}>
        <span className="spinner" style={{ width: 28, height: 28 }} />
      </div>
    );
  }
  return children;
}
