"use client";

import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  CalendarClockIcon,
  LockIcon,
  PieChartIcon,
  PiggyBankIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { formatMinorUnitsAsCurrency } from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { Badge } from "@/shared/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Progress } from "@/shared/ui/progress";

interface CapabilitiesBentoProps {
  locale: Locale;
}

const WHEEL_SEGMENTS = [
  { id: "needs", percent: 50, colorClass: "bg-sky-500 dark:bg-sky-400" },
  { id: "wants", percent: 30, colorClass: "bg-violet-500 dark:bg-violet-400" },
  {
    id: "savings_debt",
    percent: 20,
    colorClass: "bg-emerald-500 dark:bg-emerald-400",
  },
] as const;

const MSI_MONTH_BARS = [
  { key: "m1", heightPercent: 100, amountMinor: 42_000 },
  { key: "m2", heightPercent: 100, amountMinor: 42_000 },
  { key: "m3", heightPercent: 74, amountMinor: 31_000 },
  { key: "m4", heightPercent: 74, amountMinor: 31_000 },
  { key: "m5", heightPercent: 43, amountMinor: 18_000 },
  { key: "m6", heightPercent: 22, amountMinor: 9_000 },
] as const;

const SINKING_FUNDS_SAMPLE = [
  {
    id: "emergency",
    currentMinor: 360_000,
    targetMinor: 500_000,
    monthlyMinor: 25_000,
    percent: 72,
  },
  {
    id: "car",
    currentMinor: 68_000,
    targetMinor: 120_000,
    monthlyMinor: 10_000,
    percent: 57,
  },
] as const;

export function CapabilitiesBento({ locale }: CapabilitiesBentoProps) {
  const t = useTranslations("pages.landing.features");
  const tItems = useTranslations("pages.landing.presetItems");

  return (
    <section
      id="features"
      className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="mx-auto mb-10 flex max-w-2xl flex-col items-start gap-3 text-start sm:items-center sm:text-center">
        <Badge variant="secondary">{t("badge")}</Badge>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="flex h-full flex-col transition-colors hover:border-primary/40">
          <CardHeader className="text-start">
            <div className="flex items-center justify-between gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 text-primary">
                <PieChartIcon className="size-4" aria-hidden="true" />
              </span>
              <Badge variant="outline" className="gap-1 font-mono tabular-nums">
                <LockIcon className="size-3" aria-hidden="true" />
                <span>100%</span>
              </Badge>
            </div>
            <CardTitle className="pt-2 text-lg">{t("wheel.title")}</CardTitle>
            <CardDescription>{t("wheel.description")}</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto flex flex-col gap-3 pt-2">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
              {WHEEL_SEGMENTS.map((segment) => (
                <div
                  key={segment.id}
                  className={segment.colorClass}
                  style={{ width: `${segment.percent}%` }}
                />
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {WHEEL_SEGMENTS.map((segment) => (
                <div
                  key={segment.id}
                  className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2 text-start"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${segment.colorClass}`}
                    />
                    <span className="truncate text-xs text-muted-foreground">
                      {tItems(segment.id)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-sm font-semibold text-foreground tabular-nums">
                    {segment.percent}%
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col transition-colors hover:border-primary/40">
          <CardHeader className="text-start">
            <div className="flex items-center justify-between gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 text-primary">
                <CalendarClockIcon className="size-4" aria-hidden="true" />
              </span>
              <Badge variant="outline" className="font-mono tabular-nums">
                0% APR
              </Badge>
            </div>
            <CardTitle className="pt-2 text-lg">{t("msi.title")}</CardTitle>
            <CardDescription>{t("msi.description")}</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto flex flex-col gap-3 pt-2">
            <div className="grid h-28 grid-cols-6 items-end gap-2 rounded-xl border border-border/70 bg-muted/20 p-3">
              {MSI_MONTH_BARS.map((bar) => (
                <div
                  key={bar.key}
                  className="flex h-full flex-col items-center justify-end gap-1.5"
                >
                  <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                    {formatMinorUnitsAsCurrency(
                      bar.amountMinor,
                      "USD",
                      locale,
                    ).replace(".00", "")}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-md bg-primary/80 transition-colors"
                      style={{ height: `${bar.heightPercent}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-medium text-foreground uppercase tabular-nums">
                    {t(`msi.months.${bar.key}`)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col transition-colors hover:border-primary/40">
          <CardHeader className="text-start">
            <div className="flex items-center justify-between gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 text-primary">
                <PiggyBankIcon className="size-4" aria-hidden="true" />
              </span>
              <Badge variant="outline">{t("sinkingFunds.badge")}</Badge>
            </div>
            <CardTitle className="pt-2 text-lg">
              {t("sinkingFunds.title")}
            </CardTitle>
            <CardDescription>{t("sinkingFunds.description")}</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto flex flex-col gap-3 pt-2">
            {SINKING_FUNDS_SAMPLE.map((fund) => (
              <div
                key={fund.id}
                className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/20 p-3 text-start"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {t(`sinkingFunds.goals.${fund.id}`)}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {formatMinorUnitsAsCurrency(
                      fund.currentMinor,
                      "USD",
                      locale,
                    )}{" "}
                    /{" "}
                    {formatMinorUnitsAsCurrency(
                      fund.targetMinor,
                      "USD",
                      locale,
                    )}
                  </span>
                </div>
                <Progress
                  value={fund.percent}
                  aria-label={t(`sinkingFunds.goals.${fund.id}`)}
                  className="gap-0"
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{t("sinkingFunds.monthlyTargetLabel")}</span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {formatMinorUnitsAsCurrency(
                      fund.monthlyMinor,
                      "USD",
                      locale,
                    )}
                    /{t("sinkingFunds.perMonth")}
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col transition-colors hover:border-primary/40">
          <CardHeader className="text-start">
            <div className="flex items-center justify-between gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 text-primary">
                <ArrowLeftRightIcon className="size-4" aria-hidden="true" />
              </span>
              <Badge variant="secondary" className="font-mono tabular-nums">
                {t("transfers.impactBadge", {
                  amount: formatMinorUnitsAsCurrency(0, "USD", locale),
                })}
              </Badge>
            </div>
            <CardTitle className="pt-2 text-lg">
              {t("transfers.title")}
            </CardTitle>
            <CardDescription>{t("transfers.description")}</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto flex flex-col gap-3 pt-2">
            <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-muted/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-start">
                  <p className="text-[11px] text-muted-foreground">
                    {t("transfers.fromLabel")}
                  </p>
                  <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                    {t("transfers.debitAccount")}
                  </p>
                </div>
                <ArrowRightIcon
                  className="size-4 shrink-0 text-primary rtl:rotate-180"
                  aria-hidden="true"
                />
                <div className="min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-start">
                  <p className="text-[11px] text-muted-foreground">
                    {t("transfers.toLabel")}
                  </p>
                  <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                    {t("transfers.creditAccount")}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs">
                <span className="text-muted-foreground">
                  {t("transfers.paymentLabel")}
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatMinorUnitsAsCurrency(65_000, "USD", locale)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
