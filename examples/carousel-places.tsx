"use client";

import { useState } from "react";
import { Glass } from "@anyglass/react";
import { Carousel } from "@/components/anyglass/carousel";
import { cn } from "@/lib/utils";

const PLACES = [
  { name: "The pass", height: "2,140 m", src: "/media/tile-cloud-left.webp", alt: "Orange clouds climbing in a pale gray sky" },
  { name: "North ridge", height: "2,480 m", src: "/media/tile-cumulus-left.webp", alt: "Pink cumulus clouds piled up over a teal sky" },
  { name: "The shelter", height: "2,610 m", src: "/media/tile-pastel-high.webp", alt: "Long pink and blue streaks of high cloud" },
  { name: "Upper lake", height: "2,730 m", src: "/media/tile-teal-left.webp", alt: "Round clouds in the shade, their tops still pink" },
  { name: "The saddle", height: "2,905 m", src: "/media/tile-cumulus-right.webp", alt: "A wall of cloud, lit from the right" },
  { name: "Summit", height: "3,120 m", src: "/media/window-cloud-dusk.webp", alt: "An orange cloud in a deep blue sky" },
];

export default function CarouselPlaces() {
  const [index, setIndex] = useState(0);
  return (
    <div className="grid w-full max-w-[820px] items-center gap-x-8 gap-y-5 md:grid-cols-[minmax(0,1fr)_220px]">
      <Carousel label="Views along the trail" items={PLACES.map(({ src, alt }) => ({ src, alt, width: 880, height: 660, loading: "lazy" }))} value={index} onValueChange={setIndex} loop={false} ratio="4 / 3" />
      <Glass tint="light" frost={18} className="rounded-[28px] px-5 py-1.5">
        <ol>
          {PLACES.map(({ name, height }, i) => (
            <li key={name} className="border-t border-white/12 first:border-0 light:border-ink/10">
              <button type="button" aria-current={i === index || undefined} onClick={() => setIndex(i)} className="flex h-11 w-full items-center text-[14px] text-white light:text-ink">
                <span className={cn("size-1.5 shrink-0 rounded-full bg-current transition-[margin,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]", i === index ? "mr-2.5" : "-ml-1.5 opacity-0")} />
                <span className="flex-1 text-left">{name}</span>
                <span className="num-thin text-[13px]">{height}</span>
              </button>
            </li>
          ))}
        </ol>
      </Glass>
    </div>
  );
}
