"use client";

import { useState } from "react";
import { Aura, Glass, GlassLight } from "@anyglass/react";
import { ColorDrop } from "@/components/anyglass/color-drop";

export default function ColorDropLamp() {
  const [color, setColor] = useState("#ffb066");
  return (
    <div className="flex flex-col items-center gap-7">
      <Glass className="relative flex h-[120px] w-[300px] flex-col justify-end rounded-[32px] p-5">
        <GlassLight>
          <Aura color={color} spread={0.7} blur={26} drift="breathe" className="-top-[70%] left-[42%] h-[190px] w-[240px]" />
        </GlassLight>
        <p className="type-title light:text-ink">Desk lamp</p>
        <p className="type-label light:text-ink/65">On, 80%</p>
      </Glass>
      <ColorDrop label="Lamp color" value={color} onValueChange={setColor} showValue={false} />
    </div>
  );
}
