"use client";

import { useState } from "react";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type PlayerCardProps = {
  cover: string;
  title: string;
  artist: string;
  /** From 0 to 1. */
  progress?: number;
  /** Display text for the time played and the time left. */
  elapsed?: string;
  remaining?: string;
  /** Initial state. Defaults to `true`. */
  defaultPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  onPrevious?: () => void;
  onNext?: () => void;
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 20; 0 gives a clear lens. */
  frost?: number;
  /** `false` stops the buttons from stretching, for a card that moves as a whole. */
  liquid?: boolean;
  /** Glass layer of the card. The buttons use the next one. */
  layer?: number;
  className?: string;
};

/** A music player card: cover, title, progress and glass controls. */
export function PlayerCard({
  cover,
  title,
  artist,
  progress = 0.38,
  elapsed = "1:24",
  remaining = "-2:17",
  defaultPlaying = true,
  onPlayingChange,
  onPrevious,
  onNext,
  tint,
  lens,
  frost,
  liquid,
  layer,
  className,
}: PlayerCardProps) {
  const [playing, setPlaying] = useState(defaultPlaying);
  const light = useGlassTheme() === "light";
  const above = layer === undefined ? undefined : layer + 1;
  const toggle = () => {
    setPlaying(!playing);
    onPlayingChange?.(!playing);
  };
  return (
    <Glass
      as="article"
      tint={tint ?? (light ? "light" : "dark")}
      lens={lens}
      frost={frost ?? 20}
      layer={layer}
      aria-label={`Now playing: ${title}`}
      className={cn("flex w-[560px] max-w-full items-center gap-4 rounded-[42px] p-4 pr-5 md:gap-6 md:p-5 md:pr-7", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={cover} alt="" width={168} height={168} loading="lazy" className="size-[104px] shrink-0 rounded-[24px] object-cover md:size-[168px] md:rounded-[28px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div>
          <p className="type-meta light:text-ink/72">Now playing</p>
          <p className="truncate text-[26px] leading-8 font-light tracking-[-0.02em]">{title}</p>
          <p className="truncate text-[14px] text-white/66 light:text-ink/72">{artist}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <div
            role="progressbar"
            aria-label="Progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="relative h-[3px] overflow-hidden rounded-full bg-white/18 light:bg-ink/14"
          >
            <span className="absolute inset-y-0 left-0 rounded-full bg-white/85 light:bg-ink/70" style={{ width: `${Math.min(1, Math.max(0, progress)) * 100}%` }} />
          </div>
          <div className="type-meta flex justify-between light:text-ink/72">
            <span>{elapsed}</span>
            <span>{remaining}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Glass as="button" type="button" layer={above} liquid={liquid} aria-label="Previous" onClick={onPrevious} className="grid size-11 place-items-center rounded-full">
            <SkipBack size={17} strokeWidth={1.6} />
          </Glass>
          <Glass as="button" type="button" tint="light" layer={above} liquid={liquid} aria-label={playing ? "Pause" : "Play"} onClick={toggle} className="grid size-14 place-items-center rounded-full">
            {playing ? <Pause size={20} strokeWidth={1.6} /> : <Play size={20} strokeWidth={1.6} />}
          </Glass>
          <Glass as="button" type="button" layer={above} liquid={liquid} aria-label="Next" onClick={onNext} className="grid size-11 place-items-center rounded-full">
            <SkipForward size={17} strokeWidth={1.6} />
          </Glass>
        </div>
      </div>
    </Glass>
  );
}
