"use client";

import { useState } from "react";
import { DotProgress } from "@/components/anyglass/dot-progress";
import { FeatureGrid } from "@/components/anyglass/feature-grid";
import { LineChart } from "@/components/anyglass/line-chart";
import { Switch } from "@/components/anyglass/switch";

/** From 10 pm to 7 am. */
const PULSE = [64, 60, 56, 53, 51, 50, 49, 51, 55, 61].map((value, i) => ({ label: `${((i + 9) % 12) + 1} ${i < 2 ? "pm" : "am"}`, value }));

/** Minutes asleep: at night, then in a nap. */
const NIGHTS = [
  { day: "Mon", night: 402, nap: 0 },
  { day: "Tue", night: 371, nap: 35 },
  { day: "Wed", night: 432, nap: 20 },
];

const hours = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

export default function FeatureGridNights() {
  const [naps, setNaps] = useState(false);
  const slept = NIGHTS.map(({ day, night, nap }) => ({ day, minutes: night + (naps ? nap : 0) }));

  return (
    <FeatureGrid
      as="h3"
      title={
        <>
          Wake up knowing <span className="type-serif">why</span>
        </>
      }
      description="It listens to your night, then says three useful things."
      features={[
        {
          title: "Your heart, hour by hour",
          text: "It slows down, then gets you ready to wake.",
          span: [2, 2],
          children: <LineChart label="Pulse, last night" data={PULSE} defaultIndex={6} format={(value) => `${value} bpm`} height={262} />,
        },
        {
          title: "Time asleep",
          text: "Not time in bed.",
          children: <p className="num-dot text-[60px] leading-none tracking-[-0.06em]">{hours(slept[2].minutes)}</p>,
        },
        {
          title: "Naps, if you want",
          text: "They count too, or not at all.",
          children: (
            <div className="flex w-full items-center justify-between gap-3 text-[14px]">
              <span aria-hidden="true">{naps ? "Naps counted" : "Nights only"}</span>
              <Switch label="Count the naps" checked={naps} onChange={setNaps} />
            </div>
          ),
        },
        {
          title: "The week so far",
          text: "Next to the eight hours you asked for.",
          span: [3, 1],
          children: (
            <dl className="flex w-full flex-col gap-3.5 text-[14px] leading-5">
              {slept.map(({ day, minutes }) => (
                <div key={day} className="grid grid-cols-[4rem_1fr_2.25rem] items-center gap-3">
                  <dt>{day}</dt>
                  <dd className="contents">
                    <DotProgress label={`${day}, sleep`} value={minutes / 480} />
                    <span className="num-thin text-right">{hours(minutes)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          ),
        },
      ]}
    />
  );
}
