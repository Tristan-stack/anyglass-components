"use client";

import { useState } from "react";
import { Button } from "@/components/anyglass/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/anyglass/card";
import { CodeField } from "@/components/anyglass/code-field";
import { DropTimer } from "@/components/anyglass/drop-timer";

export default function DropTimerResend() {
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [waiting, setWaiting] = useState(false);

  const send = () => {
    setSent(true);
    setWaiting(true);
  };

  return (
    <Card light={3} className="w-full max-w-[380px]">
      <CardHeader>
        <CardTitle>Sign in with a code</CardTitle>
        <CardDescription>{sent ? "It is in your inbox, good for ten minutes." : "We send it to your inbox."}</CardDescription>
      </CardHeader>
      <CodeField label="Code" value={code} onChange={setCode} />
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col items-start gap-3">
          <p className="type-label light:text-ink/70">{waiting ? "You can ask again soon." : sent ? "Nothing yet?" : "No password needed."}</p>
          <Button variant="glass" disabled={waiting} onClick={send} className="h-10">
            {sent ? "Resend the code" : "Send the code"}
          </Button>
        </div>
        <DropTimer label="New code" duration={30} size={88} controls={false} running={waiting} onRunningChange={setWaiting} />
      </div>
    </Card>
  );
}
