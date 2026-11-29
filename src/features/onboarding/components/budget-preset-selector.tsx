"use client";

import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatPercentageUnits } from "@/features/budget-periods/lib/budget-percentage-math";
import {
  type BudgetPresetId,
  calculatePresetAllocations,
  getBudgetPresetById,
  isBudgetPresetId,
  ONBOARDING_BUDGET_PRESETS,
} from "@/features/onboarding/constants/budget-presets";
import {
  type CurrencyCode,
  formatMinorUnitsAsCurrency,
} from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { Radio, RadioGroup } from "@/shared/ui/radio-group";

interface BudgetPresetSelectorProps {
  locale: Locale;
  currencyCode: CurrencyCode;
  incomeMinorUnits: number;
  selectedPresetId: BudgetPresetId;
  error: string | null;
  onSelectPreset: (presetId: BudgetPresetId) => void;
}

export function BudgetPresetSelector({
  locale,
  currencyCode,
  incomeMinorUnits,
  selectedPresetId,
  error,
  onSelectPreset,
}: BudgetPresetSelectorProps) {
  const t = useTranslations("features.onboarding.presets");

  const activePreset = getBudgetPresetById(selectedPresetId);
  const allocations = calculatePresetAllocations(
    incomeMinorUnits,
    activePreset.items,
  );
  const allocationById = new Map(
    allocations.map((allocation) => [
      allocation.id,
      allocation.allocatedMinorUnits,
    ]),
  );

  return (
    <div className="flex flex-col gap-5">
      <RadioGroup
        value={selectedPresetId}
        onChange={(nextValue) => {
          if (isBudgetPresetId(nextValue)) {
            onSelectPreset(nextValue);
          }
        }}
        isInvalid={error !== null}
      >
        <FieldLabel>{t("sectionTitle")}</FieldLabel>
        <FieldDescription>{t("sectionDescription")}</FieldDescription>

        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
          {ONBOARDING_BUDGET_PRESETS.map((preset) => (
            <Radio
              key={preset.id}
              value={preset.id}
              className="group flex cursor-pointer flex-col items-start gap-3 rounded-xl border border-border bg-card p-3.5 text-start transition-all select-none hover:border-primary/50 hover:bg-accent/40 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/10 data-selected:ring-1 data-selected:ring-primary dark:bg-input/20 dark:data-selected:bg-primary/15"
            >
              <div className="flex w-full items-start justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold tracking-tight text-foreground">
                    {preset.ratio}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground group-data-selected:text-primary">
                    {t(`items.${preset.id}.name`)}
                  </span>
                </div>
                <span className="hidden size-4.5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground group-data-selected:inline-flex">
                  <CheckIcon className="size-3" aria-hidden="true" />
                </span>
              </div>

              <div
                aria-hidden="true"
                className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
              >
                {preset.items.map((item) => (
                  <span
                    key={item.id}
                    style={{ flexGrow: item.percentageBps }}
                    className={cn("h-full basis-0", item.colorClass)}
                  />
                ))}
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                {t(`items.${preset.id}.bestFor`)}
              </p>
            </Radio>
          ))}
        </div>
      </RadioGroup>

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/25 p-4 text-start">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold tracking-wide text-primary">
            {t("recommendedHeading")}
          </span>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t(`items.${activePreset.id}.whenRecommended`)}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-border/70 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              {t("breakdownHeading")}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("totalLabel")}:{" "}
              <strong className="font-mono font-semibold text-foreground tabular-nums">
                {formatMinorUnitsAsCurrency(
                  incomeMinorUnits,
                  currencyCode,
                  locale,
                )}
              </strong>
            </span>
          </div>

          <ul className="flex flex-col gap-2">
            {activePreset.items.map((item) => {
              const bucketMinorUnits = allocationById.get(item.id) ?? 0;
              const percentage = formatPercentageUnits(item.percentageBps);

              return (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-background/80 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1.5 size-2.5 shrink-0 rounded-full",
                        item.colorClass,
                      )}
                    />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-medium text-foreground">
                        {t(`items.${activePreset.id}.items.${item.id}.name`)}
                      </span>
                      <span className="text-xs leading-snug text-muted-foreground">
                        {t(
                          `items.${activePreset.id}.items.${item.id}.description`,
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-0.5 text-end">
                    <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                      {formatMinorUnitsAsCurrency(
                        bucketMinorUnits,
                        currencyCode,
                        locale,
                      )}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground tabular-nums">
                      {percentage}%
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="text-xs text-muted-foreground">{t("customizeNote")}</p>
      </div>

      {error ? <FieldMessage>{error}</FieldMessage> : null}
    </div>
  );
}
