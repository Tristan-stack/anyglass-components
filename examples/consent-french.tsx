"use client";

import { ChartNoAxesColumn } from "lucide-react";
import { Consent } from "@/components/anyglass/consent";

export default function ConsentFrench() {
  return (
    // Framed for the demo. In an app, drop this box, `fixed`, `layer` and `days={0}`.
    <div className="relative -mx-3 -my-14 h-[380px] w-[calc(100%+24px)] shrink-0 md:-mx-6 md:w-[calc(100%+48px)]">
      <Consent
        fixed={false}
        layer={0}
        days={0}
        storageKey="consent-french"
        side="right"
        width={340}
        locale="fr-FR"
        icon={<ChartNoAxesColumn size={18} strokeWidth={1.5} />}
        title="On compte votre visite ?"
        description="Juste pour savoir quelles pages sont lues. Rien ne démarre sans votre accord."
        labels={{
          decline: "Refuser",
          accept: "Accepter",
          reopen: "Vos choix",
          accepted: "Vous avez accepté le {date}.",
          declined: "Vous avez refusé le {date}.",
        }}
      />
    </div>
  );
}
