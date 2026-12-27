"use client";

import { useState } from "react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/anyglass/card";
import { SlideToConfirm } from "@/components/anyglass/slide-to-confirm";

export default function SlideToConfirmPayment() {
  const [paid, setPaid] = useState(false);
  return (
    <Card light={3} className="w-full max-w-[340px]">
      <CardHeader>
        <CardTitle>Weekend in Lisbon</CardTitle>
        <CardDescription>{paid ? "Paid. The receipt is in your inbox." : "Two nights, for two"}</CardDescription>
      </CardHeader>
      <p className="num-thin text-[44px] leading-none">$420</p>
      <SlideToConfirm label="Slide to pay" doneLabel="Paid" onConfirm={() => setPaid(true)} className="w-full" />
    </Card>
  );
}
