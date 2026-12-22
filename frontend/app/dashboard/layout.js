"use client";

import { useEffect, useState } from "react";
import {
  Boxes,
  Building2,
  Calculator,
  GitCompare,
  Hammer,
  HardHat,
  Heart,
  LayoutDashboard,
  Map,
  MessageSquare,
  Paintbrush,
  PencilRuler,
  Settings2,
  ShieldCheck,
  Signpost,
  Sofa,
  UserRound,
  Users,
} from "lucide-react";
import DashShell from "@/components/dash/DashShell";
import RequireAuth from "@/components/RequireAuth";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import { buildApi } from "@/lib/api";
import { isModerator } from "@/lib/providers";

// Build sidebar steps; labels, order and visibility come from the admin-managed list (/build-steps/).
const STEP = {
  overview: { href: "/dashboard", icon: LayoutDashboard, label: "Overview" },
  lands: { href: "/dashboard/lands", icon: Map, label: "Lands" },
  budget: { href: "/dashboard/budget", icon: Calculator, label: "Budget estimate" },
  design: { href: "/dashboard/design", icon: PencilRuler, label: "House design", soon: true },
  developers: { href: "/dashboard/developers", icon: Users, label: "Developers" },
  interiors: { href: "/dashboard/interiors", icon: Sofa, label: "Interiors" },
  paints: { href: "/dashboard/paints", icon: Paintbrush, label: "Paints" },
  materials: { href: "/dashboard/materials", icon: Boxes, label: "Materials" },
  workers: { href: "/dashboard/workers", icon: HardHat, label: "Workers" },
};
const DEFAULT_STEPS = Object.keys(STEP).map((code) => ({ code, label: STEP[code].label, soon: !!STEP[code].soon }));

function Shell({ children }) {
  const { wishlist, unread } = useStore();
  const { user } = useAuth();
  const [steps, setSteps] = useState(DEFAULT_STEPS);

  useEffect(() => {
    buildApi.steps().then((rows) => rows.length && setSteps(rows)).catch(() => {});
  }, []);

  const groups = [
    {
      title: "Build a home",
      items: steps.filter((st) => STEP[st.code]).map((st) => ({ ...STEP[st.code], label: st.label, soon: st.soon })),
    },
    {
      title: "Buy a home",
      items: [
        { href: "/dashboard/homes", label: "Browse homes", icon: Building2 },
        { href: "/dashboard/wishlist", label: "Wishlist", icon: Heart, badge: wishlist.length },
        { href: "/dashboard/compare", label: "Compare", icon: GitCompare },
      ],
    },
    {
      title: "Activity",
      items: [
        { href: "/dashboard/messages", label: "Messages", icon: MessageSquare, badge: unread.messages, alert: unread.messages > 0 },
        { href: "/dashboard/orders", label: "Orders & bookings", icon: Hammer },
        { href: "/dashboard/sell-land", label: "Sell my land", icon: Signpost },
        { href: "/dashboard/account", label: "Account", icon: UserRound },
      ],
    },
    ...(isModerator(user)
      ? [{ title: "Admin", items: [{ href: "/dashboard/moderation", label: "Partner verification", icon: ShieldCheck }, { href: "/dashboard/admin", label: "Admin tools", icon: Settings2 }] }]
      : []),
  ];
  return (
    <DashShell groups={groups} home="/dashboard">
      {children}
    </DashShell>
  );
}

export default function DashboardLayout({ children }) {
  return (
    <RequireAuth area="customer">
      <Shell>{children}</Shell>
    </RequireAuth>
  );
}
