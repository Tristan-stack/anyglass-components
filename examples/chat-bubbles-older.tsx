"use client";

import { useRef, useState } from "react";
import { ChatBubbles, type ChatMessage } from "@/components/anyglass/chat-bubbles";

const LINES: Array<[string, string]> = [
  ["noa", "Tide is out until four"],
  ["noa", "We could walk to the island"],
  ["ivo", "I'm in. How long is it?"],
  ["me", "Forty minutes, an hour with stops"],
  ["me", "Bring boots, the middle stays wet"],
  ["ivo", "Boots, water, something to eat. Anything else?"],
  ["noa", "A jacket. The wind turns once you pass the rocks, and there is nowhere to hide from it on the way back"],
  ["me", "I'll take the big flask"],
];

const THREAD: ChatMessage[] = Array.from({ length: 200 }, (_, i) => {
  const [from, text] = LINES[i % LINES.length];
  return { id: `m${i}`, from, text, time: `${9 + (i % 8)}:${String((i * 7) % 60).padStart(2, "0")}`, day: i % 40 === 0 ? `Week ${i / 40 + 1}` : undefined };
});

export default function ChatBubblesOlder() {
  const [shown, setShown] = useState(40);
  const asked = useRef(false);

  return (
    <ChatBubbles
      messages={THREAD.slice(-shown)}
      me="me"
      names={{ noa: "Noa", ivo: "Ivo" }}
      onOlder={() => {
        if (asked.current || shown >= THREAD.length) return;
        asked.current = true;
        // Replace with your own request.
        setTimeout(() => {
          asked.current = false;
          setShown((count) => count + 40);
        }, 500);
      }}
    />
  );
}
