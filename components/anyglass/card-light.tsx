import { Aura, GlassLight, type AuraDrift } from "@anyglass/react";

type Light = {
  color: string;
  drift: AuraDrift;
  /** Position and size. Use % for positions, so they follow the size of the card. */
  className: string;
  core?: { color: string; className: string };
};

const LIGHTS: Light[] = [
  {
    color: "#8c69ff",
    drift: "breathe",
    className: "-top-[60%] left-[55%] h-[210px] w-[230px]",
    core: { color: "#cdbeff", className: "-top-[12%] left-[72%] h-[80px] w-[90px]" },
  },
  {
    color: "#1edca0",
    drift: "glide",
    className: "top-[45%] -left-[22%] h-[200px] w-[220px]",
    core: { color: "#beffdc", className: "top-[66%] -left-[2%] h-[70px] w-[80px]" },
  },
  {
    color: "#ff6e28",
    drift: "wander",
    className: "top-[52%] left-[48%] h-[210px] w-[230px]",
    core: { color: "#ffd696", className: "top-[72%] left-[66%] h-[70px] w-[80px]" },
  },
  {
    color: "#ff328c",
    drift: "glide",
    className: "-top-[58%] -left-[18%] h-[200px] w-[220px]",
    core: { color: "#ffaad7", className: "-top-[10%] left-[3%] h-[70px] w-[80px]" },
  },
  { color: "rgb(170 245 110 / 0.85)", drift: "breathe", className: "top-[8%] left-[74%] h-[170px] w-[190px]" },
  {
    color: "#ff7832",
    drift: "wander",
    className: "top-[66%] left-[14%] h-[170px] w-[240px]",
    core: { color: "#ffdca0", className: "top-[84%] left-[30%] h-[56px] w-[90px]" },
  },
];

type CardLightProps = {
  /** Which of the six lights to use; it wraps around. In a list, pass the index of the card. */
  index: number;
  /** Adds a brighter core, for a highlighted card. The fifth light has none. */
  core?: boolean;
};

/**
 * A colored light inside a glass card, one of six. Place it as the first child of a `Glass`.
 *
 * @example
 * {items.map((item, index) => (
 *   <Glass key={item.id} as="article" className="rounded-[28px] p-5">
 *     <CardLight index={index} />
 *     …
 *   </Glass>
 * ))}
 */
export function CardLight({ index, core = false }: CardLightProps) {
  const light = LIGHTS[((index % LIGHTS.length) + LIGHTS.length) % LIGHTS.length];
  return (
    <GlassLight>
      <Aura color={light.color} spread={0.66} drift={light.drift} className={light.className} />
      {core && light.core ? <Aura color={light.core.color} blur={16} drift={light.drift} className={light.core.className} /> : null}
    </GlassLight>
  );
}
