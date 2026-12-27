"use client";

import { useState } from "react";
import { Dial } from "@/components/anyglass/dial";

/** Blue at 14°, orange from 24°. */
function light(temperature: number): string {
  const warm = Math.min(Math.max((temperature - 14) / 10, 0), 1);
  return `rgb(${Math.round(84 + 171 * warm)} ${Math.round(150 - 20 * warm)} ${Math.round(255 - 175 * warm)} / 0.8)`;
}

export default function DialThermostat() {
  const [temperature, setTemperature] = useState(20.5);
  return <Dial label="Living room" value={temperature} onValueChange={setTemperature} min={10} max={28} step={0.5} unit="°" size={240} light={light(temperature)} />;
}
