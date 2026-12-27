import { Compare } from "@/components/anyglass/compare";

export default function CompareVertical() {
  return (
    <Compare
      before={{ src: "/media/window-cloud-dusk.webp", width: 1600, height: 1066, alt: "An orange cloud in a deep blue dusk", loading: "lazy" }}
      after={{ src: "/media/window-cloud.webp", width: 1600, height: 1066, alt: "The same cloud before the retouch, in a pale gray sky", loading: "lazy" }}
      beforeLabel="Graded"
      afterLabel="Raw"
      label="Graded and raw photo"
      orientation="vertical"
      aspectRatio="4 / 5"
      className="max-w-[340px]"
    />
  );
}
