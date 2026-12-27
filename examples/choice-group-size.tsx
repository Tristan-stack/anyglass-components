"use client";

import { useState } from "react";
import { Button } from "@/components/anyglass/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/anyglass/card";
import { ChoiceGroup } from "@/components/anyglass/choice-group";

const SIZES = ["XS", "S", "M", "L", "XL"].map((size) => ({ value: size, label: size }));

export default function ChoiceGroupSize() {
  const [size, setSize] = useState<string | null>(null);

  return (
    <Card frost={14} className="w-full max-w-[340px]">
      <CardHeader>
        <CardTitle>Wind jacket</CardTitle>
        <CardDescription>{size ? `Size ${size}, in stock` : "Choose your size"}</CardDescription>
      </CardHeader>
      <ChoiceGroup label="Size" options={SIZES} value={size} onChange={setSize} />
      <CardFooter>
        <Button disabled={!size}>Add to bag</Button>
      </CardFooter>
    </Card>
  );
}
