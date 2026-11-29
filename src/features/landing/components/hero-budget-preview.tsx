"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  BudgetWheel,
  type BudgetWheelCategory,
} from "@/features/budget-periods/components/budget-wheel";
import {
  type BudgetCategoryRole,
  type BudgetPresetId,
  calculatePresetAllocations,
  getBudgetPresetById,
} from "@/features/budget-periods/constants/budget-presets";
import {
  formatPercentageUnits,
  PERCENTAGE_TOTAL_UNITS_BIGINT,
} from "@/features/budget-periods/lib/budget-percentage-math";
import { ACCENT_COLORS_VALUES } from "@/shared/config/colors";
import { formatMinorUnitsAsCurrency } from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";

interface HeroBudgetPreviewProps {
  locale: Locale;
}

const SAMPLE_INCOME_MINOR_UNITS = 500_000;
const SAMPLE_MSI_MINOR_UNITS = 35_000;
const PREVIEW_PRESET_IDS: readonly BudgetPresetId[] = [
  "50_30_20",
  "60_20_10_10",
  "50_25_15_10",
];

function computeSampleCategoryUsage(
  role: BudgetCategoryRole,
  allocatedMinorUnits: number,
): {
  pendingFixedMinorUnits: number;
  spentMinorUnits: number;
  availableMinorUnits: number;
} {
  const allocated = BigInt(allocatedMinorUnits);
  if (role === "fixed_costs") {
    const pendingFixed = (allocated * BigInt(36)) / BigInt(100);
    const spent = (allocated * BigInt(14)) / BigInt(100);
    return {
      pendingFixedMinorUnits: Number(pendingFixed),
      spentMinorUnits: Number(spent),
      availableMinorUnits: Number(allocated - pendingFixed - spent),
    };
  }
  if (role === "guilt_free") {
    const spent = (allocated * BigInt(28)) / BigInt(100);
    return {
      pendingFixedMinorUnits: 0,
      spentMinorUnits: Number(spent),
      availableMinorUnits: Number(allocated - spent),
    };
  }
  return {
    pendingFixedMinorUnits: 0,
    spentMinorUnits: 0,
    availableMinorUnits: allocatedMinorUnits,
  };
}

export function HeroBudgetPreview({ locale }: HeroBudgetPreviewProps) {
  const t = useTranslations("pages.landing.preview");
  const tItems = useTranslations("pages.landing.presetItems");

  const [activePresetId, setActivePresetId] =
    useState<BudgetPresetId>("50_30_20");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null,
  );

  const activePreset = getBudgetPresetById(activePresetId);
  const allocations = calculatePresetAllocations(
    SAMPLE_INCOME_MINOR_UNITS,
    activePreset.items,
  );

  const categories: BudgetWheelCategory[] = activePreset.items.map(
    (item, idx) => {
      const allocatedMinorUnits = allocations[idx]?.allocatedMinorUnits ?? 0;
      const usage = computeSampleCategoryUsage(item.role, allocatedMinorUnits);
      const consumedBps =
        allocatedMinorUnits > 0
          ? Number(
              (BigInt(usage.spentMinorUnits + usage.pendingFixedMinorUnits) *
                PERCENTAGE_TOTAL_UNITS_BIGINT) /
                BigInt(allocatedMinorUnits),
            )
          : 0;

      return {
        categoryId: item.id,
        name: tItems(item.id),
        percentageBps: item.percentageBps,
        allocatedMinorUnits,
        spentMinorUnits: usage.spentMinorUnits,
        pendingFixedMinorUnits: usage.pendingFixedMinorUnits,
        availableMinorUnits: usage.availableMinorUnits,
        progressRatioBps: consumedBps,
        color: ACCENT_COLORS_VALUES[item.colorKey],
      };
    },
  );

  const totalAvailableMinorUnits = categories.reduce(
    (sum, category) => sum + category.availableMinorUnits,
    0,
  );
  const totalFixedReservedMinorUnits = categories.reduce(
    (sum, category) => sum + category.pendingFixedMinorUnits,
    0,
  );

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-primary/10 blur-3xl"
      />
      <Card className="border-border bg-card shadow-sm">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-start">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-muted-foreground">
                {t("cycleLabel")}
              </span>
              <span className="font-mono text-lg font-semibold tracking-tight text-foreground tabular-nums">
                {formatMinorUnitsAsCurrency(
                  SAMPLE_INCOME_MINOR_UNITS,
                  "USD",
                  locale,
                )}
              </span>
            </div>
            <Badge variant="secondary" className="font-mono tabular-nums">
              {activePreset.ratio}
            </Badge>
          </div>

          <fieldset
            className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0"
            aria-label={t("presetSwitcherLabel")}
          >
            {PREVIEW_PRESET_IDS.map((presetId) => {
              const preset = getBudgetPresetById(presetId);
              const isSelected = presetId === activePresetId;
              return (
                <Button
                  key={presetId}
                  type="button"
                  size="xs"
                  variant={isSelected ? "default" : "outline"}
                  className="font-mono tabular-nums"
                  onPress={() => {
                    setActivePresetId(presetId);
                    setSelectedCategoryId(null);
                  }}
                >
                  {preset.ratio.replaceAll(" ", "")}
                </Button>
              );
            })}
          </fieldset>
        </CardHeader>

        <CardContent className="flex flex-col gap-5 pt-5">
          <BudgetWheel
            mode="view"
            categories={categories}
            totalAvailableMinorUnits={totalAvailableMinorUnits}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            currencyCode="USD"
            locale={locale}
          />

          <div className="flex flex-col gap-1.5">
            {categories.map((category) => {
              const isSelected = selectedCategoryId === category.categoryId;
              return (
                <button
                  key={category.categoryId}
                  type="button"
                  onClick={() =>
                    setSelectedCategoryId(
                      isSelected ? null : category.categoryId,
                    )
                  }
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-start text-xs transition-colors",
                    isSelected
                      ? "border-primary/50 bg-muted/60"
                      : "border-border/60 bg-muted/20 hover:border-primary/30",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    <span className="truncate font-medium text-foreground">
                      {category.name}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2.5 font-mono tabular-nums">
                    <span className="text-muted-foreground">
                      {formatPercentageUnits(category.percentageBps)}%
                    </span>
                    <span className="font-semibold text-foreground">
                      {formatMinorUnitsAsCurrency(
                        category.allocatedMinorUnits,
                        "USD",
                        locale,
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-border/80 bg-muted/30 p-2.5 text-start">
              <p className="truncate text-[11px] text-muted-foreground">
                {t("kpis.available")}
              </p>
              <p className="mt-0.5 truncate font-mono text-xs font-semibold text-foreground tabular-nums sm:text-sm">
                {formatMinorUnitsAsCurrency(
                  totalAvailableMinorUnits,
                  "USD",
                  locale,
                )}
              </p>
            </div>
            <div className="rounded-lg border border-border/80 bg-muted/30 p-2.5 text-start">
              <p className="truncate text-[11px] text-muted-foreground">
                {t("kpis.fixedReserved")}
              </p>
              <p className="mt-0.5 truncate font-mono text-xs font-semibold text-foreground tabular-nums sm:text-sm">
                {formatMinorUnitsAsCurrency(
                  totalFixedReservedMinorUnits,
                  "USD",
                  locale,
                )}
              </p>
            </div>
            <div className="rounded-lg border border-border/80 bg-muted/30 p-2.5 text-start">
              <p className="truncate text-[11px] text-muted-foreground">
                {t("kpis.msiCommitment")}
              </p>
              <p className="mt-0.5 truncate font-mono text-xs font-semibold text-foreground tabular-nums sm:text-sm">
                {formatMinorUnitsAsCurrency(
                  SAMPLE_MSI_MINOR_UNITS,
                  "USD",
                  locale,
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
