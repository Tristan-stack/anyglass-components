import { Card, CardDescription, CardHeader, CardTitle } from "@/components/anyglass/card";

export default function CardLens() {
  return (
    <Card lens frost={0} className="h-56 w-full max-w-[360px] justify-end">
      <CardHeader>
        <CardTitle>A lens</CardTitle>
        <CardDescription>It magnifies what is behind it and bends it at its rim.</CardDescription>
      </CardHeader>
    </Card>
  );
}
