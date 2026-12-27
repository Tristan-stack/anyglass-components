import { Card, CardDescription, CardHeader, CardTitle } from "@/components/anyglass/card";
import { PrivacyGlass } from "@/components/anyglass/privacy-glass";

export default function PrivacyGlassCard() {
  return (
    <Card light={1} className="w-full max-w-[340px]">
      <CardHeader>
        <CardTitle>Joint account</CardTitle>
        <CardDescription>Hidden again after five seconds</CardDescription>
      </CardHeader>
      <div className="flex flex-col gap-2.5">
        <PrivacyGlass label="Balance" reveal="toggle" hideAfter={5000} className="w-full">
          $12,480.50
        </PrivacyGlass>
        <PrivacyGlass label="Account number" reveal="toggle" hideAfter={5000} className="w-full">
          4821 0093 7715
        </PrivacyGlass>
      </div>
    </Card>
  );
}
