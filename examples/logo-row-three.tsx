import { LogoRow, type LogoRowItem } from "@/components/anyglass/logo-row";

const WORKSHOPS: LogoRowItem[] = [
  {
    name: "Quenna",
    logo: (
      <svg viewBox="0 0 105.6 24" fill="none">
        <path d="M6.6 3a4.7 4.7 0 0 1 4.4 3a4.7 4.7 0 1 1 6 6a4.7 4.7 0 1 1-6 6a4.7 4.7 0 1 1-6-6a4.7 4.7 0 0 1 1.6-9zM11 9.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4z" fill="currentColor" fillRule="evenodd" />
        <path d="M28 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M38 7v14M41.9 7v5.5a4.5 4.5 0 0 0 9 0M50.9 7v10M54.8 12h10a5 5 0 1 0-1.6 3.7M68.7 17V7M68.7 11.5a4.5 4.5 0 0 1 9 0V17M81.6 17V7M81.6 11.5a4.5 4.5 0 0 1 9 0V17M94.5 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M104.5 7v10" stroke="currentColor" strokeWidth={1.8} />
      </svg>
    ),
  },
  {
    name: "Halvorn",
    logo: (
      <svg viewBox="0 0 90.5 24" fill="none">
        <path d="M.6 1.4h89.5M.6 20.6h89.5" stroke="currentColor" strokeWidth={1.2} />
        <path d="M2.2 5v12M11.2 5v12M2.2 11h9M14.2 17l5.5-12l5.5 12M16.1 13h7.2M28.8 5v12h7M36.6 5l5.5 12l5.5-12M50.4 11a6 6 0 1 0 12 0a6 6 0 1 0-12 0M66.6 17V5h4.6a3.4 3.4 0 0 1 0 6.8H66.6M71 11.8l3.8 5.2M78.8 17V5l9.5 12V5" stroke="currentColor" strokeWidth={3.2} strokeLinejoin="bevel" />
      </svg>
    ),
  },
  {
    name: "Sildra",
    logo: (
      <svg viewBox="0 0 80 24" fill="none">
        <path d="M4.4 17 8.4 3M10 17l4-14M15.6 17l4-14" stroke="currentColor" strokeWidth={2.4} />
        <path d="M32 8.6C31.2 7.5 30.1 7 28.7 7C26.8 7 25.6 8 25.6 9.4C25.6 12.8 32.4 11 32.4 14.5C32.4 16 31 17 28.9 17C27.2 17 25.9 16.4 25 15.1M36.4 17V7M36.4 1.9v2.7M40.4 17V2.5M44.4 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M54.4 2.5V17M58.4 17V7M58.4 11.6a4.6 4.6 0 0 1 4.6-4.6M67 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M77 7v10" stroke="currentColor" strokeWidth={2.3} transform="translate(3.2) skewX(-12)" />
      </svg>
    ),
  },
];

export default function LogoRowThree() {
  return <LogoRow label="Workshops" items={WORKSHOPS} pace={6} zoom={1.7} tint="light" className="max-w-[560px]" />;
}
