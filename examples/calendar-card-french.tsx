import { CalendarCard } from "@/components/anyglass/calendar-card";

const EVENTS = {
  "2026-12-05": { color: "#ff9a3c", title: "Marché de Noël", time: "11:00" },
  "2026-12-17": { color: "#ff6fa5", title: "Vol du soir", time: "17:30" },
  "2026-12-31": { color: "#a98bff", title: "Dîner chez Nora", time: "20:00" },
};

export default function CalendarCardFrench() {
  return <CalendarCard locale="fr-FR" empty="Rien de prévu" defaultMonth={new Date(2026, 11)} defaultSelected={new Date(2026, 11, 17)} events={EVENTS} />;
}
