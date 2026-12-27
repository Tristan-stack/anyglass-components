"use client";

import { useState, type FormEvent } from "react";
import { Check, MessageCircle } from "lucide-react";
import { Button } from "@/components/anyglass/button";
import { ChoiceGroup } from "@/components/anyglass/choice-group";
import { EdgeTab } from "@/components/anyglass/edge-tab";
import { TextField } from "@/components/anyglass/text-field";

const MOODS = [
  { value: "love", label: "Love it" },
  { value: "fine", label: "It's fine" },
  { value: "stuck", label: "I'm stuck" },
];

export default function EdgeTabFeedback() {
  const [mood, setMood] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const send = (event: FormEvent) => {
    event.preventDefault();
    setSent(true);
  };

  return (
    // The frame, `fixed={false}` and `layer` are only for this preview. Remove them to pin the tab to the window.
    <div className="relative -mx-3 -my-14 h-[460px] w-[calc(100%+24px)] shrink-0 md:-mx-6 md:w-[calc(100%+48px)]">
      <EdgeTab fixed={false} layer={0} side="left" label="Feedback" icon={<MessageCircle size={16} strokeWidth={1.75} />} title={sent ? "Thank you" : "How is it going?"}>
        {sent ? (
          // The submit button is unmounted, so move the focus to the message.
          <div ref={(node) => node?.focus()} tabIndex={-1} className="flex flex-col gap-5 outline-none">
            <p className="flex items-center gap-2.5 text-[14px]">
              <Check size={16} strokeWidth={1.75} className="text-glass-accent light:text-ink" /> We read every note, and yours is in.
            </p>
            <Button
              variant="glass"
              className="self-start"
              onClick={() => {
                setMood(null);
                setSent(false);
              }}
            >
              Send another
            </Button>
          </div>
        ) : (
          <form onSubmit={send} className="flex flex-col gap-5">
            <ChoiceGroup label="How is it going?" options={MOODS} value={mood} onChange={setMood} />
            <TextField label="What would make it better?" name="note" placeholder="One thing is enough" autoComplete="off" />
            <Button type="submit" size="lg" disabled={!mood}>
              Send
            </Button>
          </form>
        )}
      </EdgeTab>
    </div>
  );
}
