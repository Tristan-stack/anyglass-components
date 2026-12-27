"use client";

import { useState } from "react";
import { DropTimer } from "@/components/anyglass/drop-timer";

/** Seconds. */
const WORK = 25 * 60;
const BREAK = 5 * 60;
const SESSIONS = 4;

export default function DropTimerFocus() {
  const [resting, setResting] = useState(false);
  const [done, setDone] = useState(0);

  return (
    <div className="flex flex-col items-center gap-7">
      <DropTimer
        duration={resting ? BREAK : WORK}
        label={resting ? "Break" : "Focus"}
        onEnd={() => {
          if (!resting) setDone(done + 1);
        }}
        onTurnOver={() => setResting(!resting)}
      />
      <p className="flex items-center gap-3 text-[13px]">
        <span aria-hidden="true" className="flex gap-1.5">
          {Array.from({ length: SESSIONS }, (_, i) => (
            <span key={i} className={i < done ? "size-1.5 rounded-full bg-current" : "size-1.5 rounded-full bg-current opacity-30"} />
          ))}
        </span>
        {done} of {SESSIONS} sessions
      </p>
    </div>
  );
}
