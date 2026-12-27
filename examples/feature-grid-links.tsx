import { DotProgress } from "@/components/anyglass/dot-progress";
import { FeatureGrid } from "@/components/anyglass/feature-grid";

export default function FeatureGridLinks() {
  return (
    <FeatureGrid
      as="h3"
      title="Plan the ride, then forget the map"
      action={
        <a href="#routes" className="inline-flex min-h-10 items-center text-[14px] underline decoration-current/40 underline-offset-4 outline-none hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4">
          All routes
        </a>
      }
      color="#17c3a0"
      main={1}
      features={[
        {
          title: "Works without signal",
          text: "The whole valley is on your phone before you leave.",
          href: "#offline",
          children: (
            <div className="flex w-full flex-col gap-3 text-[13px] leading-[18px]">
              <DotProgress label="Map download" value={0.72} />
              <p>72 of 100 tiles</p>
            </div>
          ),
        },
        {
          title: "See the climb first",
          text: "How high, how steep, how long until the top.",
          span: [2, 1],
          href: "#climbs",
          children: (
            <p className="flex items-baseline gap-2">
              <span className="num-dot text-[64px] leading-none tracking-[-0.06em]">640</span>
              <span className="text-[14px]">m to go up</span>
            </p>
          ),
        },
        {
          title: "Turns you can hear",
          text: "A soft click on the left, or on the right. No voice over your music.",
          span: [2, 1],
          href: "#turns",
          children: (
            <p className="flex items-baseline gap-2">
              <span className="num-dot text-[64px] leading-none tracking-[-0.06em]">200</span>
              <span className="text-[14px]">m, then left</span>
            </p>
          ),
        },
        { title: "Water on the way", text: "Every fountain, and the ones that freeze in winter.", href: "#water" },
      ]}
    />
  );
}
