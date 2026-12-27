"use client";

import { useState } from "react";
import { Card } from "@/components/anyglass/card";
import { NumberField } from "@/components/anyglass/number-field";

const BEDS = 6;

export default function NumberFieldGuests() {
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(1);
  const [infants, setInfants] = useState(0);
  const [pets, setPets] = useState(1);
  const free = BEDS - adults - children;

  return (
    <Card frost={18} className="w-full max-w-[420px]">
      <div className="flex flex-col gap-1">
        <p className="type-title">Who is coming?</p>
        <p className="text-[13px] leading-[18px] text-white/74 light:text-ink/75">{free === 0 ? "Every bed is taken." : `${free} of ${BEDS} beds left. Infants bring their own.`}</p>
      </div>
      <div className="flex flex-col gap-4">
        <NumberField labelPosition="side" label="Adults" hint="18 or over" name="adults" min={1} max={adults + free} value={adults} onValueChange={setAdults} />
        <NumberField labelPosition="side" label="Children" hint="2 to 17" name="children" max={children + free} value={children} onValueChange={setChildren} />
        <NumberField labelPosition="side" label="Infants" hint="Under 2" name="infants" max={2} value={infants} onValueChange={setInfants} />
        <NumberField labelPosition="side" label="Pets" hint="One small dog" name="pets" max={1} value={pets} onValueChange={setPets} />
      </div>
    </Card>
  );
}
