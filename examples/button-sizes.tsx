import { Button } from "@/components/anyglass/button";

export default function ButtonSizes() {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-3">
        <Button size="sm">Small</Button>
        <Button size="sm" variant="glass">
          Small
        </Button>
      </div>
      <div className="flex items-center gap-3">
        <Button size="lg">Large</Button>
        <Button size="lg" variant="glass">
          Large
        </Button>
      </div>
    </div>
  );
}
