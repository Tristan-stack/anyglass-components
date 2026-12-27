"use client";

import { useState } from "react";
import { Card } from "@/components/anyglass/card";
import { RangeFilter, type RangeFilterValue } from "@/components/anyglass/range-filter";

const STAYS = [
  { name: "Shepherd's hut", place: "On the plateau", price: 64, view: "cumulus-left" },
  { name: "Skylight room", place: "Old town", price: 78, view: "pastel-high" },
  { name: "Orchard cabin", place: "By the river", price: 86, view: "teal-left" },
  { name: "Quayside studio", place: "Harbor", price: 92, view: "cloud-right" },
  { name: "Pine loft", place: "Forest edge", price: 104, view: "teal-right" },
  { name: "Weaver's house", place: "Old town", price: 112, view: "pastel-low" },
  { name: "Glass cabin", place: "On the plateau", price: 118, view: "cumulus-right" },
  { name: "Garden flat", place: "Near the park", price: 124, view: "cloud-left" },
  { name: "Boathouse", place: "By the lake", price: 128, view: "teal-left" },
  { name: "South rooms", place: "Harbor", price: 136, view: "pastel-high" },
  { name: "Dune house", place: "By the sea", price: 145, view: "cumulus-left" },
  { name: "Observatory room", place: "Above the clouds", price: 152, view: "cloud-right" },
  { name: "Stone barn", place: "In the valley", price: 168, view: "pastel-low" },
  { name: "Rooftop flat", place: "Old town", price: 176, view: "cumulus-right" },
  { name: "Lighthouse rooms", place: "By the sea", price: 210, view: "teal-right" },
  { name: "Lake house", place: "By the lake", price: 245, view: "cloud-left" },
  { name: "Villa in the pines", place: "Forest edge", price: 310, view: "teal-left" },
];
const PRICES = STAYS.map((stay) => stay.price);
const ROWS = 4;
const QUIET = "text-white/74 light:text-ink/90";

export default function RangeFilterStays() {
  const [range, setRange] = useState<RangeFilterValue>([90, 180]);
  const found = STAYS.filter(({ price }) => price >= range[0] && price <= range[1]);

  return (
    <Card frost={18} className="w-full max-w-[440px]">
      <RangeFilter
        label="Price per night"
        data={PRICES}
        min={50}
        max={350}
        step={5}
        value={range}
        onValueChange={setRange}
        resultLabel={(count) => (count === 1 ? "stay" : "stays")}
        format={(value) => `$${value}`}
        height={140}
      />
      <div className="h-[280px]">
        <ul className="flex flex-col">
          {found.slice(0, ROWS).map(({ name, place, price, view }) => (
            <li key={name} className="flex h-15 items-center gap-3 border-t border-white/10 light:border-ink/10">
              <span className="size-10 shrink-0 rounded-[12px] bg-cover bg-center" style={{ backgroundImage: `url(/media/tile-${view}.webp)` }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] leading-5">{name}</span>
                <span className={`block truncate text-[12px] leading-4 ${QUIET}`}>{place}</span>
              </span>
              <span className="num-thin text-[17px]">${price}</span>
            </li>
          ))}
        </ul>
        <p className={`border-t border-white/10 pt-3 text-[13px] light:border-ink/10 ${QUIET}`}>
          {found.length === 0 ? "Nothing at this price. Pull a drop to look wider." : found.length > ROWS ? `and ${found.length - ROWS} more` : "That is all of them."}
        </p>
      </div>
    </Card>
  );
}
