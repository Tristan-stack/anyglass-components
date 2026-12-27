"use client";

import { useState } from "react";
import { Card } from "@/components/anyglass/card";
import { Switch } from "@/components/anyglass/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/anyglass/tabs";

const PANELS = [
  { id: "alerts", label: "Alerts", settings: ["Replies to you", "Weekly summary"] },
  { id: "privacy", label: "Privacy", settings: ["Show when you are online", "Let others find you by email"] },
  { id: "display", label: "Display", settings: ["Compact lists", "Large text"] },
];

export default function TabsSettings() {
  const [on, setOn] = useState(["Replies to you", "Show when you are online"]);
  const turn = (setting: string, next: boolean) => setOn(next ? [...on, setting] : on.filter((one) => one !== setting));

  return (
    <Card frost={14} className="w-full max-w-[380px]">
      <Tabs defaultValue="alerts" className="flex flex-col items-start gap-6">
        <TabsList>
          {PANELS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {PANELS.map(({ id, settings }) => (
          <TabsContent key={id} value={id} className="w-full">
            <ul className="flex flex-col gap-4">
              {settings.map((setting) => (
                <li key={setting} className="flex items-center justify-between gap-4 text-[14px]">
                  {setting}
                  <Switch label={setting} checked={on.includes(setting)} onChange={(next) => turn(setting, next)} />
                </li>
              ))}
            </ul>
          </TabsContent>
        ))}
      </Tabs>
    </Card>
  );
}
