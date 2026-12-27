"use client";

import { useState } from "react";
import { Link, Mail, MessageCircle, Share } from "lucide-react";
import { DropMenu } from "@/components/anyglass/drop-menu";

export default function DropMenuSide() {
  const [sent, setSent] = useState("Share this photo");
  return (
    <div className="flex w-full max-w-[320px] flex-col gap-10">
      <p className="type-label light:text-ink/70">{sent}</p>
      <DropMenu
        label="Share"
        icon={<Share size={18} strokeWidth={1.6} />}
        direction="right"
        items={[
          { label: "Message", icon: <MessageCircle size={18} strokeWidth={1.6} />, onSelect: () => setSent("Sent as a message") },
          { label: "Mail", icon: <Mail size={18} strokeWidth={1.6} />, onSelect: () => setSent("Sent by mail") },
          { label: "Copy", icon: <Link size={18} strokeWidth={1.6} />, onSelect: () => setSent("Link copied") },
        ]}
      />
    </div>
  );
}
