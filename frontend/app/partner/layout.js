"use client";

import { Briefcase, Building2, ClipboardList, Footprints, Images, Inbox, LayoutDashboard, Map, Package, Receipt, UserRound, UsersRound } from "lucide-react";
import DashShell from "@/components/dash/DashShell";
import RequireAuth from "@/components/RequireAuth";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import { typeLabel } from "@/lib/accountTypes";

const PROFILE_LABEL = { organization: "Company profile", worker: "My profile", interior: "Studio profile", shop: "Shop profile", land_seller: "Seller profile" };

function navFor(type, unread) {
  const work = {
    developer: [
      { href: "/partner/portfolio", label: "My works", icon: Footprints },
      { href: "/partner/listings", label: "Homes for sale", icon: Building2 },
      { href: "/partner/lands", label: "Lands for sale", icon: Map },
      { href: "/partner/requirements", label: "Hire workers", icon: ClipboardList },
    ],
    interior: [{ href: "/partner/portfolio", label: "Portfolio", icon: Images }],
    shop: [
      { href: "/partner/products", label: "Products", icon: Package },
      { href: "/partner/orders", label: "Orders", icon: Receipt, badge: unread.new_orders, alert: unread.new_orders > 0 },
    ],
    land_seller: [{ href: "/partner/lands", label: "My lands", icon: Map }],
    worker: [],
    organization: [{ href: "/partner/requirements", label: "Projects & proposals", icon: ClipboardList }],
  }[type] || [];
  return [
    {
      title: `${typeLabel(type)} workspace`,
      items: [
        { href: "/partner", label: "Dashboard", icon: LayoutDashboard },
        { href: "/partner/profile", label: PROFILE_LABEL[type] || "Business profile", icon: UserRound },
        ...work,
      ],
    },
    {
      title: "Communication",
      items: [
        { href: "/partner/inbox", label: type === "worker" ? "Job requests" : "Inbox", icon: Inbox, badge: unread.inbox, alert: unread.inbox > 0 },
        ...(type !== "organization" ? [{ href: "/partner/opportunities", label: "Opportunities", icon: Briefcase }] : []),
        ...(type !== "worker" ? [{ href: "/partner/team", label: "Team", icon: UsersRound }] : []),
      ],
    },
  ];
}

function Shell({ children }) {
  const { user } = useAuth();
  const { unread } = useStore();
  return (
    <DashShell groups={navFor(user?.account_type, unread)} home="/partner" partner badge={<span className="badge badge-navy">{typeLabel(user?.account_type)}</span>}>
      {children}
    </DashShell>
  );
}

export default function PartnerLayout({ children }) {
  return (
    <RequireAuth area="partner">
      <Shell>{children}</Shell>
    </RequireAuth>
  );
}
