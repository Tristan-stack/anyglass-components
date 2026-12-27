"use client";

import { useRef } from "react";
import { EmailCapture, type EmailCaptureResult } from "@/components/anyglass/email-capture";

export default function EmailCaptureWaitlist() {
  // Stands in for the server. Send the same address twice to get the `"already"` state.
  const list = useRef(new Set<string>());

  const join = async (email: string): Promise<EmailCaptureResult> => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    if (email.endsWith(".con")) return { error: "No mail server answers at this address. Is it .com?" };
    if (list.current.has(email)) return "already";
    list.current.add(email);
  };

  return (
    <EmailCapture
      as="h3"
      title={
        <>
          A desk by the <span className="type-serif">window</span>
        </>
      }
      description="Twelve quiet desks above the harbor. We open in March, and the list picks first."
      note="Two emails: the opening date, then your turn to pick. Nothing after that."
      cta="Save my place"
      labels={{ done: "Your place is saved." }}
      onSubmit={join}
    />
  );
}
