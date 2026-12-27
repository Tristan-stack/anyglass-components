"use client";

import { useState } from "react";
import { Button } from "@/components/anyglass/button";
import { Card } from "@/components/anyglass/card";
import { DateRange, daysBetween, type DateRangeValue } from "@/components/anyglass/date-range";

const NIGHT = 118;
const CLEANING = 45;
const TAKEN = new Set(["2027-01-09", "2027-01-10", "2027-01-11", "2027-01-22", "2027-01-23", "2027-02-05", "2027-02-06"]);

const nights = (count: number) => (count === 1 ? "1 night" : `${count} nights`);
const QUIET = "text-white/74 light:text-ink/90";

export default function DateRangeStay() {
  const [stay, setStay] = useState<DateRangeValue | null>({ start: "2027-01-14", end: "2027-01-19" });
  const count = stay ? daysBetween(stay.start, stay.end) : 0;

  return (
    <Card frost={18} className="w-full max-w-[380px]">
      <div className="flex items-center gap-4">
        <span className="size-14 shrink-0 rounded-[18px] bg-cover bg-center" style={{ backgroundImage: "url(/media/tile-cumulus-right.webp)" }} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-light">Glass cabin</p>
          <p className={`truncate text-[13px] ${QUIET}`}>On the plateau, sleeps two</p>
        </div>
      </div>
      <form className="flex flex-col gap-5" onSubmit={(event) => event.preventDefault()}>
        <DateRange
          label="Arrival and departure"
          name="stay"
          required
          value={stay}
          onValueChange={setStay}
          min="2027-01-04"
          max="2027-03-31"
          minDays={2}
          disabledDate={(day) => TAKEN.has(day)}
          countLabel={(days) => nights(days - 1)}
        />
        <dl className="flex flex-col gap-2 text-[14px]">
          <div className="flex justify-between">
            <dt className={QUIET}>
              ${NIGHT} × {nights(count)}
            </dt>
            <dd className="tabular-nums">${count * NIGHT}</dd>
          </div>
          <div className="flex justify-between">
            <dt className={QUIET}>Cleaning</dt>
            <dd className="tabular-nums">${CLEANING}</dd>
          </div>
          <div className="mt-1 flex items-baseline justify-between border-t border-white/12 pt-4 light:border-ink/10">
            <dt>Total</dt>
            <dd className="num-dot text-[30px] leading-8">${count * NIGHT + CLEANING}</dd>
          </div>
        </dl>
        <Button type="submit" size="lg">
          Book the cabin
        </Button>
      </form>
    </Card>
  );
}
