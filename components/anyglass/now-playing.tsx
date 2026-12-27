"use client";

import { useState, type ReactNode } from "react";
import { Airplay, Pause, Play, Shuffle, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { Aura, Glass, GlassLight, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type NowPlayingAction = {
  /** Read by screen readers. */
  label: string;
  /** A 16 px icon. */
  icon: ReactNode;
  onClick?: () => void;
  /** Shows the button in milky glass, for a toggle that is on. */
  active?: boolean;
};

type NowPlayingProps = {
  cover: string;
  title: string;
  artist: string;
  /** From 0 to 1. */
  progress?: number;
  /** Initial state. Defaults to `true`. */
  defaultPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  onPrevious?: () => void;
  onNext?: () => void;
  /** Buttons on the right, hidden on phones. Defaults to shuffle, volume and AirPlay. */
  actions?: NowPlayingAction[];
  /** Color of a soft light inside the bar, for example the main color of the cover. */
  light?: string;
  /** Tint of the bar. Defaults to `clear`. The track is always dark. */
  tint?: GlassTint;
  /** Magnifies and bends what is behind the bar. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 14. */
  frost?: number;
  /** `false` stops the buttons from stretching, for a bar that moves as a whole. */
  liquid?: boolean;
  /** Glass layer of the bar. The buttons and the track use the next one. */
  layer?: number;
  className?: string;
};

const DEFAULT_ACTIONS: NowPlayingAction[] = [
  { label: "Shuffle", icon: <Shuffle size={16} strokeWidth={1.6} /> },
  { label: "Volume", icon: <Volume2 size={16} strokeWidth={1.6} /> },
  { label: "AirPlay", icon: <Airplay size={16} strokeWidth={1.6} /> },
];

/**
 * A compact player bar: controls, the track with its progress, then more actions. See `PlayerCard` for a large card.
 *
 * @example
 * <NowPlaying cover="/cover.jpg" title="Pink Sky" artist="Anyglass" progress={0.42} />
 */
export function NowPlaying({
  cover,
  title,
  artist,
  progress = 0.42,
  defaultPlaying = true,
  onPlayingChange,
  onPrevious,
  onNext,
  actions = DEFAULT_ACTIONS,
  light,
  tint = "clear",
  lens,
  frost,
  liquid,
  layer,
  className,
}: NowPlayingProps) {
  const [playing, setPlaying] = useState(defaultPlaying);
  const above = layer === undefined ? undefined : layer + 1;
  const button = "grid size-10 shrink-0 place-items-center rounded-full";
  return (
    <Glass
      as="section"
      tint={tint}
      lens={lens}
      frost={frost ?? 14}
      layer={layer}
      aria-label={`Now playing: ${title}, ${artist}`}
      className={cn("relative flex h-16 w-[600px] max-w-full items-center gap-1.5 rounded-full px-3", className)}
    >
      {light ? (
        <GlassLight>
          <Aura color={light} spread={0.7} drift="glide" className="-top-[70px] left-[30%] h-[180px] w-[240px]" />
        </GlassLight>
      ) : null}
      <Glass as="button" type="button" layer={above} liquid={liquid} aria-label="Previous" onClick={onPrevious} className={button}>
        <SkipBack size={16} strokeWidth={1.6} />
      </Glass>
      <Glass
        as="button"
        type="button"
        tint="light"
        layer={above}
        liquid={liquid}
        aria-label={playing ? "Pause" : "Play"}
        onClick={() => {
          setPlaying(!playing);
          onPlayingChange?.(!playing);
        }}
        className={cn(button, "text-white light:text-ink")}
      >
        {playing ? <Pause size={16} strokeWidth={1.6} /> : <Play size={16} strokeWidth={1.6} />}
      </Glass>
      <Glass as="button" type="button" layer={above} liquid={liquid} aria-label="Next" onClick={onNext} className={button}>
        <SkipForward size={16} strokeWidth={1.6} />
      </Glass>

      <Glass tint="dark" frost={18} layer={above} className="ml-1 flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full p-1.5 pr-5 md:min-w-[200px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover} alt="" width={36} height={36} className="size-9 shrink-0 rounded-full object-cover" />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate text-[13px] leading-4 text-white">{title}</p>
          <p className="type-meta truncate leading-4">{artist}</p>
          <div
            role="progressbar"
            aria-label="Progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="relative mt-1 h-[2px] overflow-hidden rounded-full bg-white/18"
          >
            <span className="absolute inset-y-0 left-0 rounded-full bg-white/85" style={{ width: `${Math.min(1, Math.max(0, progress)) * 100}%` }} />
          </div>
        </div>
      </Glass>

      {actions.map((action) => (
        <Glass
          key={action.label}
          as="button"
          type="button"
          tint={action.active ? "light" : undefined}
          layer={above}
          liquid={liquid}
          aria-label={action.label}
          aria-pressed={action.active}
          onClick={action.onClick}
          className={cn("hidden size-9 shrink-0 place-items-center rounded-full md:grid", action.active && "text-white light:text-ink")}
        >
          {action.icon}
        </Glass>
      ))}
    </Glass>
  );
}
