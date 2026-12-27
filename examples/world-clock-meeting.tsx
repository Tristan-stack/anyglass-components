"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/anyglass/button";
import { hourIn, WorldClock } from "@/components/anyglass/world-clock";

const TEAM = [
  { name: "Lisbon", timeZone: "Europe/Lisbon" },
  { name: "Montréal", timeZone: "America/Toronto" },
  { name: "Nairobi", timeZone: "Africa/Nairobi" },
  { name: "Singapore", timeZone: "Asia/Singapore" },
];
/** Waking hours, from 7 am to 11 pm. */
const AWAKE = [7, 23] as const;

const start = Date.UTC(2027, 2, 9, 13, 0);
const awakeAt = (time: number) =>
  TEAM.filter(({ timeZone }) => {
    const hour = hourIn(timeZone, time);
    return hour >= AWAKE[0] && hour < AWAKE[1];
  });

export default function WorldClockMeeting() {
  const [time, setTime] = useState(start);
  const [sent, setSent] = useState<number | null>(null);
  const awake = awakeAt(time);
  const everyone = awake.length === TEAM.length;
  const asleep = TEAM.filter((city) => !awake.includes(city)).map((city) => city.name);

  return (
    <div className="flex w-full max-w-[720px] flex-col gap-7">
      <WorldClock label="Time of the call" cities={TEAM} value={time} onValueChange={setTime} now={start} day={AWAKE} step={30} />
      <div className="flex items-center justify-between gap-4">
        <p aria-live="polite" className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[17px] leading-6 font-light tabular-nums">
            {awake.length} of {TEAM.length} awake
          </span>
          <span className="type-label truncate light:text-ink/65">{everyone ? "A good time for everyone" : `Asleep: ${asleep.join(", ")}`}</span>
        </p>
        <Button size="lg" disabled={!everyone} icon={sent === time ? <Check size={16} strokeWidth={1.75} /> : undefined} onClick={() => setSent(time)}>
          {sent === time ? "Call planned" : "Plan the call"}
        </Button>
      </div>
    </div>
  );
}
