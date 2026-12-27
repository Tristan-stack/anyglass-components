"use client";

import { useState } from "react";
import { ActivitySky } from "@/components/anyglass/activity-sky";
import { Avatar } from "@/components/anyglass/avatar";
import { Card, CardDescription, CardTitle } from "@/components/anyglass/card";
import { Stat } from "@/components/anyglass/stat";

const DAY = 86_400_000;
const LAST = Date.UTC(2026, 11, 24);
const PLACES = ["Along the river", "Forest loop", "Old town at dawn", "Track session", "Around the lake", "Up to the lighthouse"];

/** Seeded, so the server and the browser render the same values. */
const draw = (seed: number) => {
  const value = Math.sin(seed * 91.7 + 47.3) * 24634.6345;
  return value - Math.floor(value);
};

const RUNS = Array.from({ length: 371 }, (_, i) => {
  const day = new Date(LAST - (370 - i) * DAY);
  const weekday = day.getUTCDay();
  const everyDay = i >= 149 && i < 174;
  if (!everyDay && (i === 148 || i === 174 || (i > 74 && i < 90) || draw(i) > [0.75, 0.3, 0.7, 0.72, 0.6, 0.45, 0.75][weekday])) return null;
  const km = Math.round([9, 5, 7, 8, 6, 5, 9][weekday] * (0.35 + 0.35 * Math.sin((i / 371) * Math.PI) + draw(i + 0.5) ** 1.6) * 10) / 10;
  return { date: day.toISOString().slice(0, 10), value: km, minutes: Math.round(km * (5.1 + 0.8 * draw(i + 0.25))), place: PLACES[Math.floor(draw(i + 0.75) * PLACES.length)] };
}).filter((run) => run !== null);

const nameOf = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(Math.round(minutes % 60)).padStart(2, "0")}`;

export default function ActivitySkyRunner() {
  const [date, setDate] = useState("2026-06-02");
  const run = RUNS.find((one) => one.date === date);

  return (
    <Card frost={18} className="w-full max-w-[800px] gap-7 max-sm:p-5">
      <div className="flex items-center gap-3.5">
        <Avatar initials="NC" size="lg" />
        <div>
          <CardTitle>Nora Cloud</CardTitle>
          <CardDescription>{RUNS.length} runs since last December</CardDescription>
        </div>
      </div>
      <ActivitySky label="Distance" unit="km" days={RUNS} end="2026-12-24" value={date} onValueChange={setDate} />
      <div aria-live="polite" className="flex min-h-[62px] flex-wrap items-end justify-between gap-x-8 gap-y-4 border-t border-white/10 pt-5 light:border-ink/10">
        <div className="flex flex-col gap-1">
          <p className="text-[15px] leading-5">{run ? run.place : "Rest day"}</p>
          <p className="text-[13px] leading-[18px] text-white/74 light:text-ink/80">{nameOf(date)}</p>
        </div>
        {run ? (
          <div className="flex gap-7">
            <Stat size="md" value={run.value} unit="km" />
            <Stat size="md" value={clock(run.minutes)} unit="h" />
            <Stat size="md" value={clock((run.minutes / run.value) * 60)} unit="/km" />
          </div>
        ) : null}
      </div>
    </Card>
  );
}
