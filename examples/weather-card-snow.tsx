import { WeatherCard } from "@/components/anyglass/weather-card";

export default function WeatherCardSnow() {
  return (
    <WeatherCard
      city="Tromsø"
      temperature={-6}
      condition="snow"
      summary="Light snow"
      high={-3}
      low={-11}
      hourly={[
        { time: "Now", condition: "snow", temperature: -6 },
        { time: "15:00", condition: "snow", temperature: -7 },
        { time: "16:00", condition: "cloudy", temperature: -8 },
        { time: "17:00", condition: "night", temperature: -10 },
        { time: "18:00", condition: "night", temperature: -11 },
      ]}
    />
  );
}
