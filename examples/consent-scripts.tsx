"use client";

import { useState } from "react";
import { Button } from "@/components/anyglass/button";
import { Consent, openConsent, type ConsentChoice, type ConsentPurpose } from "@/components/anyglass/consent";

const PURPOSES: ConsentPurpose[] = [
  { id: "site", label: "Running the site", description: "Your language and your bag.", required: true },
  { id: "audience", label: "Audience", description: "Which pages are read, and for how long." },
  { id: "player", label: "Video player", description: "It remembers where you stopped." },
];

export default function ConsentScripts() {
  const [choice, setChoice] = useState<ConsentChoice | null>(null);

  const apply = (next: ConsentChoice) => {
    // Load the accepted scripts, for example:
    //   const script = document.createElement("script");
    //   script.src = "https://example.com/measure.js";
    //   document.head.append(script);
    // To stop one that is refused later, call its own opt-out function or reload the page.
    setChoice(next);
  };

  return (
    // Framed for the demo. In an app, drop this box, `fixed`, `layer` and `days={0}`:
    // the card floats in the corner of the window and the answer is saved.
    <div className="relative -mx-3 -my-14 h-[600px] w-[calc(100%+24px)] shrink-0 md:-mx-6 md:w-[calc(100%+48px)]">
      <div className="absolute inset-x-6 top-6 flex items-start justify-between gap-6 text-[14px] md:inset-x-10 md:top-10">
        <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1.5">
          {PURPOSES.map(({ id, label, required }) => (
            <div key={id} className="contents">
              <dt>{label}</dt>
              <dd className="text-white/80 light:text-ink/90">{required || choice?.[id] ? "On" : choice ? "Off" : "Waiting"}</dd>
            </div>
          ))}
        </dl>
        <Button variant="glass" onClick={() => openConsent("consent-scripts")}>
          Privacy
        </Button>
      </div>
      <Consent
        fixed={false}
        layer={0}
        days={0}
        storageKey="consent-scripts"
        title="Your visit, your call"
        description={
          <>
            Two things here use data about your visit. Both are off until you say yes. <a href="#privacy">Our privacy page</a>
          </>
        }
        purposes={PURPOSES}
        onChange={apply}
      />
    </div>
  );
}
