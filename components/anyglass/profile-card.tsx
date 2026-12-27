"use client";

import { useState } from "react";
import { Aura, Glass, GlassLight, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

type ProfileCardProps = {
  /** Image URL. */
  avatar: string;
  name: string;
  /** Short line under the name. */
  handle: string;
  /** Color of the light inside the card, for example `rgb(255 120 160 / 0.85)`. */
  light: string;
  /** Up to three figures under the name. */
  stats?: Array<{ value: string; label: string }>;
  defaultFollowing?: boolean;
  onFollowChange?: (following: boolean) => void;
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 4. */
  frost?: number;
  /** `false` stops the button from stretching. */
  liquid?: boolean;
  /** Glass layer of the card. The button uses the next one. */
  layer?: number;
  className?: string;
};

const STATS = [
  { value: "12.4k", label: "followers" },
  { value: "318", label: "following" },
  { value: "86", label: "skies" },
];

/** A profile card in thick glass, with a colored light inside and a follow button. */
export function ProfileCard({
  avatar,
  name,
  handle,
  light,
  stats = STATS,
  defaultFollowing = false,
  onFollowChange,
  tint = "clear",
  lens,
  frost,
  liquid,
  layer,
  className,
}: ProfileCardProps) {
  const [following, setFollowing] = useState(defaultFollowing);
  return (
    <Glass
      as="article"
      tint={tint}
      lens={lens}
      frost={frost ?? 4}
      bezel={30}
      layer={layer}
      aria-label={`Profile of ${name}`}
      className={cn("relative flex w-[300px] flex-col items-center gap-5 rounded-[52px] px-7 pt-9 pb-7 text-center", className)}
    >
      <GlassLight>
        <Aura color={light} spread={0.7} drift="glide" className="-top-[90px] left-[40px] h-[220px] w-[240px]" />
      </GlassLight>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={avatar} alt="" width={96} height={96} loading="lazy" className="size-24 rounded-full object-cover" />
      <div>
        <p className="text-[24px] leading-7 font-light tracking-[-0.02em]">{name}</p>
        <p className="type-meta mt-1 light:text-ink/80">{handle}</p>
      </div>
      <dl className="grid w-full" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col gap-0.5">
            <dt className="type-meta order-2 light:text-ink/80">{stat.label}</dt>
            <dd className="num-thin order-1 text-[19px]">{stat.value}</dd>
          </div>
        ))}
      </dl>
      <Glass
        as="button"
        type="button"
        tint={following ? "clear" : "light"}
        liquid={liquid}
        layer={layer === undefined ? undefined : layer + 1}
        aria-pressed={following}
        onClick={() => {
          setFollowing(!following);
          onFollowChange?.(!following);
        }}
        className="inline-flex h-[34px] w-full items-center justify-center rounded-full text-[13px] text-white light:text-ink"
      >
        {following ? "Following" : "Follow"}
      </Glass>
    </Glass>
  );
}
