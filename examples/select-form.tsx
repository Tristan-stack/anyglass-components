"use client";

import { useState } from "react";
import { Button } from "@/components/anyglass/button";
import { Select } from "@/components/anyglass/select";
import { TextField } from "@/components/anyglass/text-field";

const COUNTRIES = [
  { value: "at", label: "Austria" },
  { value: "be", label: "Belgium" },
  { value: "dk", label: "Denmark" },
  { value: "fi", label: "Finland" },
  { value: "fr", label: "France" },
  { value: "de", label: "Germany" },
  { value: "ie", label: "Ireland" },
  { value: "it", label: "Italy" },
  { value: "nl", label: "Netherlands", keywords: ["Holland"] },
  { value: "no", label: "Norway" },
  { value: "pl", label: "Poland" },
  { value: "pt", label: "Portugal" },
  { value: "es", label: "Spain" },
  { value: "se", label: "Sweden" },
  { value: "ch", label: "Switzerland" },
];

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français", description: "French" },
  { value: "de", label: "Deutsch", description: "German" },
  { value: "es", label: "Español", description: "Spanish" },
];

export default function SelectForm() {
  const [saved, setSaved] = useState("");
  return (
    <form
      className="@container w-full max-w-[560px]"
      onChange={() => setSaved("")}
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(new URLSearchParams([...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value)])).toString());
      }}
    >
      <div className="grid items-start gap-5 @md:grid-cols-2">
        <TextField label="City" name="city" defaultValue="Lisbon" autoComplete="address-level2" required />
        <Select label="Country" name="country" options={COUNTRIES} autoComplete="country" required />
        <Select label="Language" name="language" options={LANGUAGES} defaultValue="en" hint="For the emails we send you." className="@md:col-span-2" />
      </div>
      <div className="mt-6 flex items-center gap-4">
        <Button type="submit" size="lg">
          Save
        </Button>
        <p role="status" className="type-meta min-w-0 truncate text-white/70 light:text-ink/70">
          {saved ? `Sent: ${saved}` : ""}
        </p>
      </div>
    </form>
  );
}
