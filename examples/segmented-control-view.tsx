"use client";

import { useState } from "react";
import { Card } from "@/components/anyglass/card";
import { SegmentedControl } from "@/components/anyglass/segmented-control";

const PHOTOS = [
  { name: "Cumulus", time: "6:12 AM", src: "/media/avatar-cumulus.webp" },
  { name: "Pink sky", time: "8:47 PM", src: "/media/cover-pink-sky.webp" },
  { name: "Last light", time: "9:05 PM", src: "/media/avatar-pink-sky.webp" },
];

export default function SegmentedControlView() {
  const [view, setView] = useState<"grid" | "list">("grid");
  const grid = view === "grid";

  return (
    <Card frost={14} className="w-full max-w-[420px]">
      <div className="flex items-center justify-between gap-4">
        <p className="text-[15px]">Monday</p>
        <SegmentedControl
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: "grid", label: "Grid" },
            { value: "list", label: "List" },
          ]}
        />
      </div>
      <ul className={grid ? "grid min-h-[156px] grid-cols-3 gap-3" : "flex min-h-[156px] flex-col justify-between"}>
        {PHOTOS.map(({ name, time, src }) => (
          <li key={name} className={grid ? "flex flex-col gap-2" : "flex items-center gap-3"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" width={112} height={112} className={grid ? "aspect-square w-full rounded-[18px] object-cover" : "size-11 rounded-[14px] object-cover"} />
            <span className="text-[13px]">{name}</span>
            {grid ? null : <span className="ml-auto text-[13px] text-white/74 tabular-nums light:text-ink/70">{time}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
