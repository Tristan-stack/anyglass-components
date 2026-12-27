"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/anyglass/button";
import { Card } from "@/components/anyglass/card";
import { ChoiceGroup } from "@/components/anyglass/choice-group";
import { Stepper, StepperPanels } from "@/components/anyglass/stepper";
import { TextField } from "@/components/anyglass/text-field";

const STEPS = [{ label: "Profile" }, { label: "Workspace" }, { label: "Review" }];

const SIZES = [
  { value: "solo", label: "Just me" },
  { value: "small", label: "2 to 10" },
  { value: "large", label: "More than 10" },
];

export default function StepperOnboarding() {
  const id = useId();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("Ada Moreau");
  const [email, setEmail] = useState("");
  const [team, setTeam] = useState("");
  const [size, setSize] = useState("small");

  // One form per step, so the browser only validates the visible fields.
  const next = (event: FormEvent) => {
    event.preventDefault();
    setStep(step + 1);
  };
  const finished = step === STEPS.length;
  const review = [
    ["Name", name],
    ["Email", email],
    ["Workspace", team],
    ["Team", SIZES.find((option) => option.value === size)?.label],
  ];

  return (
    <Card frost={12} className="w-full max-w-[440px] gap-6">
      <Stepper label="Set up your workspace" steps={STEPS} value={step} onValueChange={setStep} />

      <StepperPanels value={step}>
        <form id={`${id}-0`} onSubmit={next} className="flex flex-col gap-4">
          <TextField label="Name" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
          <TextField label="Email" type="email" autoComplete="email" placeholder="you@example.com" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </form>

        <form id={`${id}-1`} onSubmit={next} className="flex flex-col gap-4">
          <TextField label="Workspace name" placeholder="Cloud studio" required value={team} onChange={(event) => setTeam(event.target.value)} />
          <div className="flex flex-col gap-2">
            <p aria-hidden="true" className="type-label px-1 light:text-ink/65">
              Team size
            </p>
            <ChoiceGroup label="Team size" options={SIZES} value={size} onChange={setSize} />
          </div>
        </form>

        <form id={`${id}-2`} onSubmit={next}>
          <dl className="flex flex-col">
            {review.map(([term, detail]) => (
              <div key={term} className="flex h-10 items-center justify-between gap-6 border-b border-white/10 px-1 text-[14px] last:border-0 light:border-ink/10">
                <dt className="text-white/70 light:text-ink/70">{term}</dt>
                <dd className="min-w-0 truncate">{detail}</dd>
              </div>
            ))}
          </dl>
        </form>

        <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center">
          <p className="type-title max-w-full truncate">{team} is ready</p>
          <p className="type-label light:text-ink/65">We sent a link to {email}.</p>
        </div>
      </StepperPanels>

      <div className="flex justify-between">
        <Button variant="glass" disabled={step === 0 || finished} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {/* A single button for all the steps, to keep the focus. */}
        {finished ? (
          <Button key="next" onClick={() => setStep(0)}>
            Start over
          </Button>
        ) : (
          <Button key="next" type="submit" form={`${id}-${step}`}>
            {step < STEPS.length - 1 ? "Continue" : "Create workspace"}
          </Button>
        )}
      </div>
    </Card>
  );
}
