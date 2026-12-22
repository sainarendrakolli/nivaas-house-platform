"use client";

import { Inbox } from "lucide-react";
import Conversations from "@/components/dash/Conversations";
import { PageHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";

export default function PartnerInbox() {
  const { user } = useAuth();
  const worker = user?.account_type === "worker";
  return (
    <>
      <PageHeader icon={Inbox} title={worker ? "Job requests" : "Inbox"} subtitle={worker ? "Requests from builders and home owners. Accept, decline or reply." : "Enquiries, consultation and site-visit requests from customers. Accept, decline or reply."} />
      <Conversations box="inbox" emptyText={worker ? "When someone hires you from the Workers page, the request appears here." : "When customers contact you from your profile or listings, their messages appear here."} />
    </>
  );
}
