"use client";

import { useEffect, useRef, useState } from "react";
import { ChatBubbles, type ChatMessage } from "@/components/anyglass/chat-bubbles";
import { PromptInput } from "@/components/anyglass/prompt-input";

const START: ChatMessage[] = [
  { id: "a1", from: "theo", text: "The keys are with the neighbor, blue door", time: "17:02" },
  { id: "a2", from: "theo", text: "Anything you need before you get here?", time: "17:02" },
];
const ANSWERS = ["Good, I'll wait for you there", "Take the coast road, it's quicker at this hour", "See you tonight!"];

// Simulated server. The second message fails, to show the retry button.
export default function ChatBubblesReply() {
  const [messages, setMessages] = useState(START);
  const [typing, setTyping] = useState(false);
  const sent = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (ms: number, act: () => void) => timers.current.push(setTimeout(act, ms));
  const mark = (id: string, status: ChatMessage["status"]) => setMessages((list) => list.map((message) => (message.id === id ? { ...message, status } : message)));

  const deliver = (id: string, answer: string) => {
    later(700, () => mark(id, "sent"));
    later(1500, () => {
      mark(id, "read");
      setTyping(true);
    });
    later(3900, () => {
      setTyping(false);
      setMessages((list) => [...list, { id: `answer-${id}`, from: "theo", text: answer, time: "17:05" }]);
    });
  };

  const send = (text: string) => {
    const turn = sent.current;
    sent.current = turn + 1;
    setMessages((list) => [...list, { id: `mine-${turn}`, from: "me", text, time: "17:04", status: "sending" }]);
    if (turn === 1) later(900, () => mark("mine-1", "failed"));
    else deliver(`mine-${turn}`, ANSWERS[turn % ANSWERS.length]);
  };

  return (
    <div className="flex h-[480px] w-[420px] max-w-full flex-col gap-3">
      <ChatBubbles
        messages={messages}
        me="me"
        names={{ theo: "Theo" }}
        typing={typing ? "theo" : null}
        onRetry={(id) => {
          mark(id, "sending");
          deliver(id, ANSWERS[1]);
        }}
        className="h-auto min-h-0 w-full flex-1"
      />
      <PromptInput placeholder="Write to Theo…" onSubmit={({ text }) => text && send(text)} />
    </div>
  );
}
