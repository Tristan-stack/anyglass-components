"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/anyglass/button";
import { VoiceOrb, type VoiceOrbState } from "@/components/anyglass/voice-orb";

/** Scripted exchange, `until` in seconds. */
const EXCHANGE: Array<{ state: VoiceOrbState; until: number }> = [
  { state: "listening", until: 3.4 },
  { state: "thinking", until: 5.6 },
  { state: "speaking", until: 9.6 },
];

/** Simulated voice level. */
const voice = (t: number) => (Math.sin(t * 2.3) > -0.7 ? 0.5 + 0.26 * Math.sin(t * 15) + 0.2 * Math.sin(t * 6.1) : 0.04);

export default function VoiceOrbExchange() {
  const [on, setOn] = useState(false);
  const [now, setNow] = useState<{ state: VoiceOrbState; level: number }>({ state: "idle", level: 0 });

  useEffect(() => {
    if (!on) return;
    const start = performance.now();
    let frame = 0;
    const play = () => {
      const t = (performance.now() - start) / 1000;
      const step = EXCHANGE.find((part) => t < part.until);
      setNow({ state: step?.state ?? "idle", level: voice(t) });
      if (step) frame = requestAnimationFrame(play);
      else setOn(false);
    };
    frame = requestAnimationFrame(play);
    return () => {
      cancelAnimationFrame(frame);
      setNow({ state: "idle", level: 0 });
    };
  }, [on]);

  return (
    <div className="flex flex-col items-center gap-10">
      <VoiceOrb state={now.state} level={now.level} />
      <Button variant="glass" onClick={() => setOn(!on)}>
        {on ? "Stop" : "Talk to it"}
      </Button>
    </div>
  );
}
