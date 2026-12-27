"use client";

import { useState } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card, CardDescription } from "@/components/anyglass/card";
import { LineChart } from "@/components/anyglass/line-chart";
import { SegmentedControl } from "@/components/anyglass/segmented-control";

const DAYS = Array.from({ length: 30 }, (_, i) => (i < 7 ? `Nov ${24 + i}` : `Dec ${i - 6}`));
const DAILY = [2140, 2310, 2280, 2520, 3180, 3420, 2610, 2390, 2480, 2700, 2660, 3350, 3710, 3040, 2780, 2830, 3010, 2950, 3620, 4080, 3390, 3120, 3260, 3480, 3410, 4170, 4630, 3890, 3950, 4218];
const DAILY_BEFORE = [1980, 2050, 2110, 2090, 2560, 2710, 2240, 2020, 2130, 2190, 2260, 2640, 2880, 2410, 2150, 2230, 2300, 2280, 2790, 2940, 2520, 2310, 2360, 2450, 2400, 2910, 3120, 2700, 2590, 2680];
const WEEKS = ["Sep 30", "Oct 7", "Oct 14", "Oct 21", "Oct 28", "Nov 4", "Nov 11", "Nov 18", "Nov 25", "Dec 2", "Dec 9", "Dec 16", "Dec 23"];
const WEEKLY = [13900, 14620, 14180, 15240, 16100, 15730, 16480, 17350, 18710, 19950, 21930, 24460, 27748];
const WEEKLY_BEFORE = [12100, 11840, 12630, 13050, 12780, 13420, 13260, 13890, 14010, 13650, 14240, 14530, 14120];

const points = (labels: string[], values: number[]) => values.map((value, i) => ({ label: labels[i], value }));
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const dollars = (value: number) => `$${value.toLocaleString("en-US")}`;

const PERIODS = {
  "7d": { name: "7 days", labels: DAYS.slice(-7), values: DAILY.slice(-7), before: DAILY.slice(-14, -7) },
  "30d": { name: "30 days", labels: DAYS, values: DAILY, before: DAILY_BEFORE },
  "90d": { name: "90 days", labels: WEEKS, values: WEEKLY, before: WEEKLY_BEFORE },
};
type Period = keyof typeof PERIODS;
const OPTIONS = (Object.keys(PERIODS) as Period[]).map((value) => ({ value, label: PERIODS[value].name }));

export default function LineChartRevenue() {
  const [period, setPeriod] = useState<Period>("30d");
  const { name, labels, values, before } = PERIODS[period];
  const total = sum(values);
  const change = (total / sum(before) - 1) * 100;
  const Arrow = change < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <Card frost={18} className="w-full max-w-[600px]">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="flex flex-col gap-1">
          <CardDescription>Revenue</CardDescription>
          <p className="num-dot text-[38px] leading-10">{dollars(total)}</p>
          <p className="flex items-center gap-1 text-[13px] text-white/74 light:text-ink/65">
            <Arrow size={14} strokeWidth={1.75} aria-hidden="true" />
            {Math.abs(change).toFixed(1)}% {change < 0 ? "less" : "more"} than the {name} before
          </p>
        </div>
        <SegmentedControl label="Period" options={OPTIONS} value={period} onChange={setPeriod} />
      </div>
      <LineChart label="Revenue" data={points(labels, values)} compare={{ label: `Previous ${name}`, data: points(labels, before) }} format={dollars} height={260} />
    </Card>
  );
}
