import { Carousel } from "@/components/anyglass/carousel";

const EVENING = [
  { src: "/media/window-pastel.webp", width: 1600, height: 1068, alt: "Thin pink and gold clouds across a pale sky", title: "6:40 pm", caption: "The high clouds catch the light first." },
  { src: "/media/window-teal.webp", width: 1600, height: 900, alt: "A bank of clouds, pink on top and blue below", title: "7:05 pm", caption: "Then the bank over the hills." },
  { src: "/media/window-cloud.webp", width: 1600, height: 1066, alt: "An orange cloud in a pale gray sky", title: "7:20 pm", caption: "One cloud left in the sun." },
  { src: "/media/window-cloud-dusk.webp", width: 1600, height: 1066, alt: "The same cloud, orange in a deep blue sky", title: "7:32 pm", caption: "And the night behind it." },
];

export default function CarouselSlideshow() {
  return <Carousel label="An evening sky, from 6:40 to 7:32 pm" items={EVENING.map((image) => ({ ...image, loading: "lazy" }))} autoPlay={4000} ratio="16 / 9" className="max-w-[760px]" />;
}
