"use client";

import { useState } from "react";
import { PricingPlans, type PricingPlan } from "@/components/anyglass/pricing-plans";

const PLANS: PricingPlan[] = [
  {
    id: "single",
    name: "One typeface",
    description: "The family of your choice, in every weight.",
    price: 48,
    note: "one payment",
    features: ["9 weights and their italics", "Desktop and web", "1 website"],
    cta: "Buy one typeface",
  },
  {
    id: "library",
    name: "The library",
    description: "Every family we have drawn, and the next ones.",
    price: 180,
    note: "one payment",
    features: ["All 11 families", "Desktop, web and apps", "Unlimited websites", "New families for 3 years"],
    cta: "Buy the library",
  },
];

export default function PricingPlansOnce() {
  const [chosen, setChosen] = useState<string | null>(null);

  return (
    <PricingPlans
      as="h3"
      title={
        <>
          Pay once, set it <span className="type-serif">forever</span>
        </>
      }
      recommended="library"
      plans={PLANS}
      onSelect={setChosen}
      footnote={<p role="status">{chosen ? `In your bag: ${PLANS.find((plan) => plan.id === chosen)?.name}.` : "Taxes included. 30 days to change your mind."}</p>}
      className="max-w-[720px]"
    />
  );
}
