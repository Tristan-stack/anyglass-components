import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/anyglass/button";

export default function ButtonLink() {
  return (
    <Button href="/playground" size="lg" variant="glass" icon={<ArrowUpRight size={15} strokeWidth={1.75} />}>
      Open the playground
    </Button>
  );
}
