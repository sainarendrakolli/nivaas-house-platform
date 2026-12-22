"use client";

import { MessageSquare } from "lucide-react";
import Conversations from "@/components/dash/Conversations";
import { PageHeader } from "@/components/ui";

export default function Messages() {
  return (
    <>
      <PageHeader icon={MessageSquare} title="Messages" subtitle="Your enquiries, bookings and job requests, with every reply from partners." />
      <Conversations box="sent" emptyText="Contact a developer, studio, seller, shop or worker from their page and the conversation appears here." />
    </>
  );
}
