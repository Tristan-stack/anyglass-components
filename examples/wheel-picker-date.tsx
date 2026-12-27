"use client";

import { useState } from "react";
import { WheelPicker } from "@/components/anyglass/wheel-picker";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));
const YEARS = Array.from({ length: 12 }, (_, i) => String(2026 + i));

export default function WheelPickerDate() {
  const [[month, day, year], setDate] = useState([11, 23, 0]);
  return (
    <div className="flex w-full flex-col items-center gap-5">
      <WheelPicker
        label="Departure"
        columns={[
          { label: "Month", options: MONTHS },
          { label: "Day", options: DAYS },
          { label: "Year", options: YEARS },
        ]}
        value={[month, day - 1, year]}
        onValueChange={([m, d, y]) => setDate([m, d + 1, y])}
      />
      <p className="type-label light:text-ink/70">
        Leaving on {MONTHS[month]} {day}, {YEARS[year]}
      </p>
    </div>
  );
}
