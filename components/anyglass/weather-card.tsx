import { Cloud, CloudRain, CloudSnow, CloudSun, Moon, Sun, type LucideIcon } from "lucide-react";
import { Aura, Glass, GlassLight, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type WeatherCondition = "sunny" | "partly-cloudy" | "cloudy" | "rain" | "snow" | "night";

export type WeatherHour = {
  /** Display text, such as "Now", "14:00" or "3 PM". */
  time: string;
  condition: WeatherCondition;
  temperature: number;
};

type WeatherCardProps = {
  city: string;
  temperature: number;
  condition: WeatherCondition;
  /** Text under the temperature. Defaults to the name of the condition. */
  summary?: string;
  high: number;
  low: number;
  /** The next hours, 5 or 6 columns. The first one is marked as now. */
  hourly?: WeatherHour[];
  /** Color of the light inside the card. Follows the condition by default. */
  light?: string;
  /** Glass tint. Defaults to `clear`. */
  tint?: GlassTint;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** Background blur in px. Defaults to 4. */
  frost?: number;
  /** Glass layer of the card. The hourly forecast uses the next one. */
  layer?: number;
  className?: string;
};

const CONDITIONS: Record<WeatherCondition, { icon: LucideIcon; label: string; light: string }> = {
  sunny: { icon: Sun, label: "Sunny", light: "rgb(255 154 60 / 0.9)" },
  "partly-cloudy": { icon: CloudSun, label: "Partly cloudy", light: "rgb(169 139 255 / 0.85)" },
  cloudy: { icon: Cloud, label: "Cloudy", light: "rgb(150 140 210 / 0.8)" },
  rain: { icon: CloudRain, label: "Light rain", light: "rgb(77 141 255 / 0.85)" },
  snow: { icon: CloudSnow, label: "Snow", light: "rgb(170 210 255 / 0.85)" },
  night: { icon: Moon, label: "Clear night", light: "rgb(96 78 255 / 0.85)" },
};

/**
 * A weather card: current temperature, highs and lows, and the next hours.
 *
 * @example
 * <WeatherCard
 *   city="Paris"
 *   temperature={14}
 *   condition="partly-cloudy"
 *   high={16}
 *   low={9}
 *   hourly={[
 *     { time: "Now", condition: "partly-cloudy", temperature: 14 },
 *     { time: "15:00", condition: "sunny", temperature: 16 },
 *     { time: "16:00", condition: "sunny", temperature: 15 },
 *     { time: "17:00", condition: "cloudy", temperature: 13 },
 *     { time: "18:00", condition: "night", temperature: 11 },
 *   ]}
 * />
 */
export function WeatherCard({ city, temperature, condition, summary, high, low, hourly = [], light, tint = "clear", lens, frost, layer, className }: WeatherCardProps) {
  const current = CONDITIONS[condition];
  const Icon = current.icon;
  return (
    <Glass
      as="article"
      tint={tint}
      lens={lens}
      frost={frost ?? 4}
      bezel={30}
      layer={layer}
      aria-label={`Weather in ${city}: ${temperature}°, ${summary ?? current.label}`}
      className={cn("relative flex w-[340px] max-w-full flex-col gap-5 rounded-[44px] p-6", className)}
    >
      <GlassLight>
        <Aura color={light ?? current.light} spread={0.7} drift="glide" className="-top-[90px] -right-[70px] h-[230px] w-[250px]" />
      </GlassLight>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[14px] leading-5">{city}</p>
          <p className="type-meta text-white/80 light:text-ink/80">Now</p>
        </div>
        <Icon size={22} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-white/85 light:text-ink/75" />
      </header>

      <div>
        <p className="flex items-start leading-none">
          {temperature < 0 ? <span className="mt-[27px] mr-0.5 text-[34px] leading-none font-extralight">−</span> : null}
          <span className="num-dot text-[84px] leading-none tracking-[-0.04em]">{Math.abs(temperature)}</span>
          <span className="mt-1 ml-0.5 text-[30px] leading-none font-extralight">°</span>
        </p>
        <p className="mt-3 flex items-baseline justify-between gap-3">
          <span className="type-serif truncate text-[20px] leading-6">{summary ?? current.label}</span>
          <span className="type-meta shrink-0 text-white/80 light:text-ink/80">
            H {high}° · L {low}°
          </span>
        </p>
      </div>

      {hourly.length ? (
        <Glass
          as="ol"
          layer={layer === undefined ? undefined : layer + 1}
          aria-label="Next hours"
          className="grid rounded-[24px] px-2 py-3"
          style={{ gridTemplateColumns: `repeat(${hourly.length}, minmax(0, 1fr))` }}
        >
          {hourly.map((hour, index) => {
            const HourIcon = CONDITIONS[hour.condition].icon;
            return (
              <li key={`${hour.time}-${index}`} className="flex flex-col items-center gap-2">
                <span className="type-meta flex items-center gap-1 whitespace-nowrap text-white/80 light:text-ink/80">
                  {index === 0 ? <span aria-hidden="true" className="size-1 rounded-full bg-glass-accent light:bg-glass-accent-deep" /> : null}
                  {hour.time}
                </span>
                <HourIcon size={16} strokeWidth={1.5} aria-hidden="true" className="text-white/85 light:text-ink/75" />
                <span className="num-thin text-[13px]">
                  <span className="sr-only">{CONDITIONS[hour.condition].label}, </span>
                  {hour.temperature}°
                </span>
              </li>
            );
          })}
        </Glass>
      ) : null}
    </Glass>
  );
}
