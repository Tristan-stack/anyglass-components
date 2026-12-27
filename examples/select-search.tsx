"use client";

import { useState } from "react";
import { Select, type SelectGroup } from "@/components/anyglass/select";

// Every time zone of the browser, grouped by continent.
const ZONES = Object.values(
  Intl.supportedValuesOf("timeZone").reduce<Record<string, SelectGroup>>((groups, zone) => {
    const [area, ...city] = zone.split("/");
    if (!city.length) return groups;
    (groups[area] ??= { label: area, options: [] }).options.push({ value: zone, label: city.join(", ").replaceAll("_", " "), keywords: [area] });
    return groups;
  }, {}),
);

export default function SelectSearch() {
  const [zone, setZone] = useState("Europe/Lisbon");
  return (
    <Select
      searchable
      label="Time zone"
      hint="Reminders are sent at 9:00 there."
      options={ZONES}
      value={zone}
      onValueChange={setZone}
      className="w-full max-w-[340px]"
    />
  );
}
