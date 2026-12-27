import { Slider } from "@/components/anyglass/slider";

export default function SliderRange() {
  return (
    <div className="w-full max-w-[340px]">
      <Slider defaultValue={[20, 80]} step={5} aria-label="Price range" />
    </div>
  );
}
