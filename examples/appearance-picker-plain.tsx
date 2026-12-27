import { AppearancePicker } from "@/components/anyglass/appearance-picker";

export default function AppearancePickerPlain() {
  return (
    <AppearancePicker defaultValue="auto" names={{ light: "Day", auto: "System", dark: "Night" }}>
      <p className="type-serif text-[60px] leading-none">Aa</p>
    </AppearancePicker>
  );
}
