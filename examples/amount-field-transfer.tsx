"use client";

import { useState } from "react";
import { AmountField } from "@/components/anyglass/amount-field";
import { Button } from "@/components/anyglass/button";

const BALANCE = 2480;
const dollars = (value: number) => `$${value.toLocaleString("en-US")}`;

export default function AmountFieldTransfer() {
  const [text, setText] = useState("1,280");
  const amount = Number(text.replace(/[^\d.]/g, "")) || 0;
  const over = amount > BALANCE;

  return (
    <form onSubmit={(event) => event.preventDefault()} className="flex w-full max-w-[320px] flex-col gap-5">
      <AmountField
        label="Send to Nora"
        currency="$"
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-invalid={over}
        hint={over ? `More than your balance, ${dollars(BALANCE)}` : `${dollars(BALANCE - amount)} left after this`}
      />
      <Button type="submit" size="lg" disabled={!amount || over}>
        Send
      </Button>
    </form>
  );
}
