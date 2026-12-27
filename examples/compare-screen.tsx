import { Compare } from "@/components/anyglass/compare";

export default function CompareScreen() {
  return (
    <Compare
      before={{ src: "/media/compare-screen-light.webp", width: 1600, height: 1000, alt: "The overview of a shop: revenue, orders per day, last orders", loading: "lazy" }}
      after={{ src: "/media/compare-screen-dark.webp", width: 1600, height: 1000, alt: "The same screen in its dark theme", loading: "lazy" }}
      beforeLabel="Light"
      afterLabel="Dark"
      label="Light and dark theme"
      defaultValue={67}
      aspectRatio="8 / 5"
      className="max-w-[760px] rounded-[22px]"
    />
  );
}
