"use client";

import { useState } from "react";
import { CodeField } from "@/components/anyglass/code-field";

/** Demo only. Check the code on your server. */
const RIGHT = "240731";

const MESSAGES = {
  typing: `This demo takes ${RIGHT}`,
  checking: "Checking…",
  wrong: "That is not the code. Try again.",
  right: "You are in.",
};

export default function CodeFieldCheck() {
  const [code, setCode] = useState("");
  const [state, setState] = useState<keyof typeof MESSAGES>("typing");

  const change = (next: string) => {
    if (state === "checking") return;
    setCode(next);
    setState(next.length === RIGHT.length ? "checking" : "typing");
    if (next.length < RIGHT.length) return;
    window.setTimeout(() => {
      setState(next === RIGHT ? "right" : "wrong");
      if (next !== RIGHT) setCode("");
    }, 700);
  };

  return (
    <div className="flex w-full max-w-[340px] flex-col gap-3">
      <CodeField label="Code sent to you@example.com" value={code} onChange={change} />
      <p role="status" className="px-1 text-[13px] text-white/80 light:text-ink/90">
        {MESSAGES[state]}
      </p>
    </div>
  );
}
