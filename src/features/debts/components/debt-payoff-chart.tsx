"use client";

import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import type {
  DebtStrategy,
  DebtTimelinePoint,
} from "@/features/debts/lib/debt-payoff-simulator";
import {
  type CurrencyCode,
  formatMinorUnitsAsCurrency,
  getCurrencyMinorUnits,
} from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/shared/ui/chart";

interface DebtPayoffChartProps {
  currencyCode: CurrencyCode;
  locale: Locale;
  activeStrategy: DebtStrategy;
  snowballTimeline: readonly DebtTimelinePoint[];
  avalancheTimeline: readonly DebtTimelinePoint[];
  snowballLabel: string;
  avalancheLabel: string;
  monthAxisLabel: (month: number) => string;
}

interface ChartDatum {
  month: number;
  snowballMinor: number;
  avalancheMinor: number;
}

function buildSampledChartData(
  snowballTimeline: readonly DebtTimelinePoint[],
  avalancheTimeline: readonly DebtTimelinePoint[],
): ChartDatum[] {
  const maxLength = Math.max(snowballTimeline.length, avalancheTimeline.length);
  if (maxLength === 0) {
    return [];
  }

  const allPoints: ChartDatum[] = [];
  for (let i = 0; i < maxLength; i += 1) {
    const snowballPoint = snowballTimeline[i];
    const avalanchePoint = avalancheTimeline[i];
    allPoints.push({
      month: i,
      snowballMinor: Number(
        snowballPoint?.totalRemainingMinorUnits ?? BigInt(0),
      ),
      avalancheMinor: Number(
        avalanchePoint?.totalRemainingMinorUnits ?? BigInt(0),
      ),
    });
  }

  if (allPoints.length <= 36) {
    return allPoints;
  }

  const sampled: ChartDatum[] = [];
  const step = Math.ceil((allPoints.length - 1) / 35);
  for (let i = 0; i < allPoints.length - 1; i += step) {
    const point = allPoints[i];
    if (point) {
      sampled.push(point);
    }
  }
  const lastPoint = allPoints[allPoints.length - 1];
  if (lastPoint) {
    sampled.push(lastPoint);
  }
  return sampled;
}

export function DebtPayoffChart({
  currencyCode,
  locale,
  activeStrategy,
  snowballTimeline,
  avalancheTimeline,
  snowballLabel,
  avalancheLabel,
  monthAxisLabel,
}: DebtPayoffChartProps) {
  const chartData = useMemo(
    () => buildSampledChartData(snowballTimeline, avalancheTimeline),
    [snowballTimeline, avalancheTimeline],
  );

  const chartConfig = useMemo<ChartConfig>(
    () => ({
      snowballMinor: {
        label: snowballLabel,
        color: "var(--chart-2)",
      },
      avalancheMinor: {
        label: avalancheLabel,
        color: "var(--chart-1)",
      },
    }),
    [snowballLabel, avalancheLabel],
  );

  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const compactFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    [locale],
  );

  if (chartData.length <= 1) {
    return null;
  }

  const divisor = 10 ** minorUnits;

  return (
    <ChartContainer config={chartConfig} className="h-60 w-full">
      <AreaChart
        data={chartData}
        margin={{ top: 8, right: 12, left: 12, bottom: 0 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="month"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
          tickFormatter={(value) => monthAxisLabel(Number(value))}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(value) =>
            compactFormatter.format(Number(value) / divisor)
          }
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => {
                const rawMonth = payload?.[0]?.payload?.month;
                return typeof rawMonth === "number"
                  ? monthAxisLabel(rawMonth)
                  : "";
              }}
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">
                    {name === "snowballMinor" ? snowballLabel : avalancheLabel}
                  </span>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatMinorUnitsAsCurrency(
                      Number(value),
                      currencyCode,
                      locale,
                    )}
                  </span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Area
          type="monotone"
          dataKey="snowballMinor"
          stroke="var(--color-snowballMinor)"
          fill="var(--color-snowballMinor)"
          fillOpacity={activeStrategy === "snowball" ? 0.24 : 0.08}
          strokeWidth={activeStrategy === "snowball" ? 2.5 : 1.75}
          dot={false}
        />
        <Area
          type="monotone"
          dataKey="avalancheMinor"
          stroke="var(--color-avalancheMinor)"
          fill="var(--color-avalancheMinor)"
          fillOpacity={activeStrategy === "avalanche" ? 0.24 : 0.08}
          strokeWidth={activeStrategy === "avalanche" ? 2.5 : 1.75}
          dot={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}
