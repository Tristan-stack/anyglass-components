"use client";

import { useEffect, useState } from "react";
import { PlayerCard } from "@/components/anyglass/player-card";

/** `length` in seconds. */
const TRACKS = [
  { title: "Pink Sky", artist: "Nora Cloud", cover: "/media/cover-pink-sky.webp", length: 221 },
  { title: "Six in the Morning", artist: "Nora Cloud", cover: "/media/avatar-cumulus.webp", length: 187 },
  { title: "Last Light", artist: "Elio Marsh", cover: "/media/avatar-pink-sky.webp", length: 254 },
];

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function PlayerCardQueue() {
  const [index, setIndex] = useState(0);
  const [at, setAt] = useState(64);
  const [playing, setPlaying] = useState(false);
  const { length, ...track } = TRACKS[index];

  const go = (step: number) => {
    setIndex((index + step + TRACKS.length) % TRACKS.length);
    setAt(0);
  };

  // Simulates playback. With an <audio>, use `onTimeUpdate` instead.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setAt((seconds) => (seconds + 1) % length), 1000);
    return () => window.clearInterval(timer);
  }, [playing, length]);

  return (
    <PlayerCard
      {...track}
      progress={at / length}
      elapsed={clock(at)}
      remaining={`-${clock(length - at)}`}
      defaultPlaying={false}
      onPlayingChange={setPlaying}
      onPrevious={() => go(-1)}
      onNext={() => go(1)}
    />
  );
}
