"use client";

import {
  CheckIcon,
  MinusIcon,
  PaletteIcon,
  PlusIcon,
  RotateCcwIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import {
  BudgetWheel,
  type BudgetWheelCategory,
} from "@/features/budget-periods/components/budget-wheel";
import {
  BUDGET_PRESETS,
  type BudgetCategoryRole,
  type BudgetPreset,
  calculatePresetAllocations,
} from "@/features/budget-periods/constants/budget-presets";
import type {
  BudgetEditorDataDto,
  BudgetEditorItemDto,
} from "@/features/budget-periods/schemas/budget-template-schema";
import { updateBudgetTemplateAction } from "@/features/budget-periods/server/actions";
import { getCategoryColor } from "@/features/budget-periods/utils/budget-math";
import {
  MAX_BUDGET_CATEGORIES,
  MIN_BUDGET_CATEGORIES,
  MIN_CATEGORY_BPS,
  SNAP_STEP_BPS,
  TOTAL_BUDGET_BPS,
} from "@/features/budget-periods/utils/wheel-geometry";
import {
  ACCENT_COLORS,
  ACCENT_COLORS_VALUES,
  type AccentColor,
} from "@/shared/config/colors";
import { formatMinorUnitsAsCurrency } from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { FieldMessage } from "@/shared/ui/field";
import { Popover, PopoverTrigger } from "@/shared/ui/popover";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface BudgetEditorProps {
  locale: Locale;
  initialData: BudgetEditorDataDto;
}

interface DraftBudgetItem {
  draftKey: string;
  categoryId?: string;
  name: string;
  role: BudgetCategoryRole;
  color: AccentColor | null;
  percentageBps: number;
}

const DEFAULT_ROLE_ACCENT: Record<BudgetCategoryRole, AccentColor> = {
  fixed_costs: "cyan",
  guilt_free: "purple",
  savings: "green",
  investments: "green",
  custom: "yellow",
};

function toDraftItems(items: BudgetEditorItemDto[]): DraftBudgetItem[] {
  return items.map((item) => ({
    draftKey: item.categoryId,
    categoryId: item.categoryId,
    name: item.name,
    role: item.role,
    color: item.color,
    percentageBps: item.percentageBps,
  }));
}

function serializeDraft(items: DraftBudgetItem[]): string {
  return JSON.stringify(
    items.map((item) => ({
      categoryId: item.categoryId ?? null,
      name: item.name.trim(),
      role: item.role,
      color: item.color,
      percentageBps: item.percentageBps,
    })),
  );
}

function pickNextAccentColor(items: DraftBudgetItem[]): AccentColor {
  const used = new Set(
    items
      .map((item) => item.color ?? DEFAULT_ROLE_ACCENT[item.role])
      .filter(Boolean),
  );
  for (const swatch of ACCENT_COLORS) {
    if (!used.has(swatch.key)) {
      return swatch.key;
    }
  }
  return ACCENT_COLORS[items.length % ACCENT_COLORS.length]?.key ?? "blue";
}

export function BudgetEditor({ locale, initialData }: BudgetEditorProps) {
  const t = useTranslations("features.budgetPeriods.budgetsPage");
  const tPresets = useTranslations("features.onboarding.presets");
  const tUserColors = useTranslations("common.navigation.userMenu.accents");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [draftItems, setDraftItems] = useState<DraftBudgetItem[]>(() =>
    toDraftItems(initialData.items),
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const totalBps = draftItems.reduce(
    (sum, item) => sum + item.percentageBps,
    0,
  );
  const isTotalValid = totalBps === TOTAL_BUDGET_BPS;
  const areAllItemsValid = draftItems.every((item) => {
    const trimmed = item.name.trim();
    return (
      trimmed.length > 0 &&
      trimmed.length <= 60 &&
      item.percentageBps >= MIN_CATEGORY_BPS &&
      item.percentageBps <= TOTAL_BUDGET_BPS - MIN_CATEGORY_BPS &&
      item.percentageBps % SNAP_STEP_BPS === 0
    );
  });

  const isDirty =
    serializeDraft(draftItems) !==
    serializeDraft(toDraftItems(initialData.items));

  const allocatedByDraftKey = new Map<string, number>();
  if (isTotalValid) {
    const calculated = calculatePresetAllocations(
      initialData.incomeMinorUnits,
      draftItems.map((item) => ({
        id: item.draftKey,
        percentageBps: item.percentageBps,
      })),
    );
    for (const row of calculated) {
      allocatedByDraftKey.set(row.id, row.allocatedMinorUnits);
    }
  } else {
    const incomeBigInt = BigInt(Math.max(0, initialData.incomeMinorUnits));
    for (const item of draftItems) {
      const amount =
        (incomeBigInt * BigInt(Math.max(0, item.percentageBps))) /
        BigInt(TOTAL_BUDGET_BPS);
      allocatedByDraftKey.set(item.draftKey, Number(amount));
    }
  }

  const usedFallbackColors = new Set<string>();
  const wheelCategories: BudgetWheelCategory[] = draftItems.map(
    (item, index) => {
      const allocatedMinorUnits = allocatedByDraftKey.get(item.draftKey) ?? 0;
      const cssColor = item.color
        ? ACCENT_COLORS_VALUES[item.color]
        : getCategoryColor(item.role, index, usedFallbackColors);

      return {
        categoryId: item.draftKey,
        name: item.name.trim() || t("editor.untitledCategory"),
        percentageBps: item.percentageBps,
        allocatedMinorUnits,
        spentMinorUnits: 0,
        pendingFixedMinorUnits: 0,
        availableMinorUnits: allocatedMinorUnits,
        progressRatioBps: 0,
        color: cssColor,
      };
    },
  );

  function handleAdjustBoundary(
    leftIndex: number,
    rightIndex: number,
    nextLeftBps: number,
    nextRightBps: number,
  ) {
    setFormError(null);
    setDraftItems((prev) =>
      prev.map((item, idx) => {
        if (idx === leftIndex) {
          return { ...item, percentageBps: nextLeftBps };
        }
        if (idx === rightIndex) {
          return { ...item, percentageBps: nextRightBps };
        }
        return item;
      }),
    );
  }

  function handleInsertAtBoundary(boundaryIndex: number) {
    if (draftItems.length >= MAX_BUDGET_CATEGORIES) {
      return;
    }

    const leftIndex = boundaryIndex;
    const rightIndex = (boundaryIndex + 1) % draftItems.length;
    const leftItem = draftItems[leftIndex];
    const rightItem = draftItems[rightIndex];
    if (!leftItem || !rightItem) {
      return;
    }

    const donorIndex =
      leftItem.percentageBps >= rightItem.percentageBps
        ? leftIndex
        : rightIndex;
    const donor = draftItems[donorIndex];
    if (!donor || donor.percentageBps < MIN_CATEGORY_BPS * 2) {
      return;
    }

    const borrowBps = donor.percentageBps >= 1500 ? 1000 : MIN_CATEGORY_BPS;
    const newKey = `draft-${crypto.randomUUID()}`;
    const nextItem: DraftBudgetItem = {
      draftKey: newKey,
      name: t("editor.newCategoryDefaultName", {
        number: draftItems.length + 1,
      }),
      role: "custom",
      color: pickNextAccentColor(draftItems),
      percentageBps: borrowBps,
    };

    setFormError(null);
    setDraftItems((prev) => {
      const updated = prev.map((item, idx) =>
        idx === donorIndex
          ? { ...item, percentageBps: item.percentageBps - borrowBps }
          : item,
      );
      updated.splice(leftIndex + 1, 0, nextItem);
      return updated;
    });
    setSelectedKey(newKey);
  }

  function handleAddCategory() {
    if (draftItems.length >= MAX_BUDGET_CATEGORIES) {
      return;
    }

    let largestIndex = 0;
    let largestBps = -1;
    for (let i = 0; i < draftItems.length; i += 1) {
      const bps = draftItems[i]?.percentageBps ?? 0;
      if (bps > largestBps) {
        largestBps = bps;
        largestIndex = i;
      }
    }

    if (largestBps < MIN_CATEGORY_BPS * 2) {
      return;
    }
    handleInsertAtBoundary(largestIndex);
  }

  function handleStepPercentage(index: number, deltaBps: number) {
    const target = draftItems[index];
    if (!target || draftItems.length < 2) {
      return;
    }

    setFormError(null);

    if (deltaBps < 0) {
      if (target.percentageBps + deltaBps < MIN_CATEGORY_BPS) {
        return;
      }
      const neighborIndex = (index + 1) % draftItems.length;
      setDraftItems((prev) =>
        prev.map((item, idx) => {
          if (idx === index) {
            return { ...item, percentageBps: item.percentageBps + deltaBps };
          }
          if (idx === neighborIndex) {
            return { ...item, percentageBps: item.percentageBps - deltaBps };
          }
          return item;
        }),
      );
      return;
    }

    let donorIndex = -1;
    let donorBps = -1;
    for (let i = 0; i < draftItems.length; i += 1) {
      if (i === index) {
        continue;
      }
      const bps = draftItems[i]?.percentageBps ?? 0;
      if (bps >= MIN_CATEGORY_BPS + deltaBps && bps > donorBps) {
        donorBps = bps;
        donorIndex = i;
      }
    }

    if (donorIndex === -1) {
      return;
    }

    setDraftItems((prev) =>
      prev.map((item, idx) => {
        if (idx === index) {
          return { ...item, percentageBps: item.percentageBps + deltaBps };
        }
        if (idx === donorIndex) {
          return { ...item, percentageBps: item.percentageBps - deltaBps };
        }
        return item;
      }),
    );
  }

  function handleDirectPercentInput(index: number, rawPercent: string) {
    setFormError(null);
    const trimmed = rawPercent.trim();
    if (trimmed.length === 0) {
      setDraftItems((prev) =>
        prev.map((item, idx) =>
          idx === index ? { ...item, percentageBps: 0 } : item,
        ),
      );
      return;
    }

    if (!/^\d{1,3}$/.test(trimmed)) {
      return;
    }

    const numericPercent = Number.parseInt(trimmed, 10);
    if (numericPercent > 100) {
      return;
    }

    setDraftItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? { ...item, percentageBps: numericPercent * SNAP_STEP_BPS }
          : item,
      ),
    );
  }

  function handleDeleteCategory(index: number) {
    if (draftItems.length <= MIN_BUDGET_CATEGORIES) {
      return;
    }

    const removed = draftItems[index];
    if (!removed) {
      return;
    }

    const remaining = draftItems.filter((_, idx) => idx !== index);
    let recipientIndex = 0;
    let maxBps = -1;
    for (let i = 0; i < remaining.length; i += 1) {
      const bps = remaining[i]?.percentageBps ?? 0;
      if (bps > maxBps) {
        maxBps = bps;
        recipientIndex = i;
      }
    }

    setFormError(null);
    setDraftItems(
      remaining.map((item, idx) =>
        idx === recipientIndex
          ? {
              ...item,
              percentageBps: item.percentageBps + removed.percentageBps,
            }
          : item,
      ),
    );
    if (selectedKey === removed.draftKey) {
      setSelectedKey(null);
    }
  }

  function handleApplyPreset(preset: BudgetPreset) {
    const usedInitialIds = new Set<string>();
    const nextDraft: DraftBudgetItem[] = preset.items.map((presetItem) => {
      const matchingExisting = initialData.items.find(
        (existing) =>
          existing.role === presetItem.role &&
          !usedInitialIds.has(existing.categoryId),
      );
      if (matchingExisting) {
        usedInitialIds.add(matchingExisting.categoryId);
      }

      const categoryId = matchingExisting?.categoryId;
      return {
        draftKey: categoryId ?? `preset-${preset.id}-${presetItem.id}`,
        ...(categoryId ? { categoryId } : {}),
        name: tPresets(`items.${preset.id}.items.${presetItem.id}.name`),
        role: presetItem.role,
        color: presetItem.colorKey,
        percentageBps: presetItem.percentageBps,
      };
    });

    setFormError(null);
    setSelectedKey(null);
    setDraftItems(nextDraft);
    toast.info(t("toast.presetAppliedTitle"), {
      description: t("toast.presetAppliedDescription", {
        preset: tPresets(`items.${preset.id}.name`),
      }),
    });
  }

  function handleResetDraft() {
    setFormError(null);
    setSelectedKey(null);
    setDraftItems(toDraftItems(initialData.items));
  }

  async function handleSave() {
    if (!isDirty || !isTotalValid || !areAllItemsValid || isSaving) {
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      const result = await updateBudgetTemplateAction({
        items: draftItems.map((item) => ({
          ...(item.categoryId ? { categoryId: item.categoryId } : {}),
          name: item.name.trim(),
          role: item.role,
          color: item.color,
          percentageBps: item.percentageBps,
        })),
      });

      if (!result.ok) {
        setFormError(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.saveFailed"),
        );
        return;
      }

      setDraftItems(toDraftItems(result.data.items));
      toast.success(t("toast.savedTitle"), {
        description: t("toast.savedDescription"),
      });
      router.refresh();
    } catch {
      setFormError(t("errors.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  }

  const canAddCategory =
    draftItems.length < MAX_BUDGET_CATEGORIES &&
    draftItems.some((item) => item.percentageBps >= MIN_CATEGORY_BPS * 2);

  const canSave = isDirty && isTotalValid && areAllItemsValid && !isSaving;

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="flex flex-col gap-1.5 text-start">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{initialData.templateName}</Badge>
          <Badge variant="secondary" className="font-mono tabular-nums">
            {formatMinorUnitsAsCurrency(
              initialData.incomeMinorUnits,
              initialData.currencyCode,
              locale,
            )}
          </Badge>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("header.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("header.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="gap-4 lg:col-span-5">
          <CardHeader className="text-start">
            <CardTitle className="text-lg">{t("wheelCard.title")}</CardTitle>
            <CardDescription>{t("wheelCard.description")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center gap-4">
            <BudgetWheel
              mode="edit"
              categories={wheelCategories}
              totalAvailableMinorUnits={initialData.incomeMinorUnits}
              editIncomeMinorUnits={initialData.incomeMinorUnits}
              editTotalBps={totalBps}
              selectedCategoryId={selectedKey}
              onSelectCategory={setSelectedKey}
              currencyCode={initialData.currencyCode}
              locale={locale}
              onAdjustBoundary={handleAdjustBoundary}
              onInsertAtBoundary={handleInsertAtBoundary}
            />
            <p className="text-center text-xs text-muted-foreground">
              {t("wheelCard.dragHint")}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-4 lg:col-span-7">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1 text-start">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg">{t("editor.title")}</CardTitle>
                <Badge
                  variant={isTotalValid ? "secondary" : "destructive"}
                  className="font-mono tabular-nums"
                >
                  {t("editor.totalAllocation", { percent: totalBps / 100 })}
                </Badge>
              </div>
              <CardDescription>
                {t("editor.countHint", {
                  count: draftItems.length,
                  max: MAX_BUDGET_CATEGORIES,
                })}
              </CardDescription>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit gap-1.5"
              isDisabled={!canAddCategory || isSaving}
              onPress={handleAddCategory}
            >
              <PlusIcon className="size-3.5" aria-hidden="true" />
              <span>{t("editor.addCategory")}</span>
            </Button>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            {draftItems.map((item, index) => {
              const isSelected = selectedKey === item.draftKey;
              const allocatedAmount =
                allocatedByDraftKey.get(item.draftKey) ?? 0;
              const trimmedName = item.name.trim();
              const isNameInvalid =
                trimmedName.length === 0 || trimmedName.length > 60;
              const isBpsInvalid =
                item.percentageBps < MIN_CATEGORY_BPS ||
                item.percentageBps > TOTAL_BUDGET_BPS - MIN_CATEGORY_BPS ||
                item.percentageBps % SNAP_STEP_BPS !== 0;

              const effectiveColorKey =
                item.color ?? DEFAULT_ROLE_ACCENT[item.role];
              const cssColor = item.color
                ? ACCENT_COLORS_VALUES[item.color]
                : getCategoryColor(item.role, index);

              return (
                <div
                  key={item.draftKey}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
                    isSelected
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card",
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <PopoverTrigger>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={t("editor.pickColorAriaLabel", {
                          name: item.name || t("editor.untitledCategory"),
                        })}
                        className="shrink-0"
                      >
                        <span
                          aria-hidden="true"
                          className="size-3.5 rounded-full"
                          style={{ backgroundColor: cssColor }}
                        />
                        <PaletteIcon className="sr-only" />
                      </Button>
                      <Popover placement="bottom start" className="w-48 p-2">
                        <div className="grid grid-cols-3 gap-1.5">
                          {ACCENT_COLORS.map((swatch) => {
                            const active = effectiveColorKey === swatch.key;
                            return (
                              <Button
                                key={swatch.key}
                                type="button"
                                variant={active ? "secondary" : "ghost"}
                                size="xs"
                                className="justify-start gap-1.5 px-2"
                                onPress={() => {
                                  setFormError(null);
                                  setDraftItems((prev) =>
                                    prev.map((row, idx) =>
                                      idx === index
                                        ? { ...row, color: swatch.key }
                                        : row,
                                    ),
                                  );
                                }}
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "size-2.5 shrink-0 rounded-full",
                                    swatch.previewClass,
                                  )}
                                />
                                <span className="truncate text-[11px]">
                                  {tUserColors(swatch.key)}
                                </span>
                              </Button>
                            );
                          })}
                        </div>
                      </Popover>
                    </PopoverTrigger>

                    <div className="min-w-0 flex-1">
                      <TextField
                        aria-label={t("editor.categoryNameLabel")}
                        value={item.name}
                        isDisabled={isSaving}
                        isInvalid={isNameInvalid}
                        onFocus={() => setSelectedKey(item.draftKey)}
                        onChange={(nextValue) => {
                          setFormError(null);
                          setDraftItems((prev) =>
                            prev.map((row, idx) =>
                              idx === index ? { ...row, name: nextValue } : row,
                            ),
                          );
                        }}
                      >
                        <InputGroup className="h-9">
                          <TextInput
                            placeholder={t("editor.categoryNamePlaceholder")}
                          />
                        </InputGroup>
                      </TextField>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        aria-label={t("editor.decreasePercentAriaLabel", {
                          name: item.name || t("editor.untitledCategory"),
                        })}
                        isDisabled={
                          isSaving ||
                          item.percentageBps - SNAP_STEP_BPS < MIN_CATEGORY_BPS
                        }
                        onPress={() =>
                          handleStepPercentage(index, -SNAP_STEP_BPS)
                        }
                      >
                        <MinusIcon className="size-3" aria-hidden="true" />
                      </Button>

                      <div className="w-16">
                        <TextField
                          aria-label={t("editor.percentLabel")}
                          value={String(Math.round(item.percentageBps / 100))}
                          isDisabled={isSaving}
                          isInvalid={isBpsInvalid}
                          onFocus={() => setSelectedKey(item.draftKey)}
                          onChange={(nextValue) =>
                            handleDirectPercentInput(index, nextValue)
                          }
                        >
                          <InputGroup className="h-7">
                            <TextInput
                              inputMode="numeric"
                              dir="ltr"
                              className="px-1.5 text-center font-mono text-xs tabular-nums"
                            />
                            <span className="pe-1.5 text-xs text-muted-foreground select-none">
                              %
                            </span>
                          </InputGroup>
                        </TextField>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        aria-label={t("editor.increasePercentAriaLabel", {
                          name: item.name || t("editor.untitledCategory"),
                        })}
                        isDisabled={
                          isSaving ||
                          !draftItems.some(
                            (other, idx) =>
                              idx !== index &&
                              other.percentageBps >=
                                MIN_CATEGORY_BPS + SNAP_STEP_BPS,
                          )
                        }
                        onPress={() =>
                          handleStepPercentage(index, SNAP_STEP_BPS)
                        }
                      >
                        <PlusIcon className="size-3" aria-hidden="true" />
                      </Button>
                    </div>

                    <span className="min-w-22 text-end font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatMinorUnitsAsCurrency(
                        allocatedAmount,
                        initialData.currencyCode,
                        locale,
                      )}
                    </span>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t("editor.deleteCategoryAriaLabel", {
                        name: item.name || t("editor.untitledCategory"),
                      })}
                      isDisabled={
                        isSaving || draftItems.length <= MIN_BUDGET_CATEGORIES
                      }
                      onPress={() => handleDeleteCategory(index)}
                    >
                      <Trash2Icon
                        className="size-3.5 text-destructive"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              );
            })}

            {!isTotalValid ? (
              <FieldMessage>
                {t("errors.totalMustEqual100", { percent: totalBps / 100 })}
              </FieldMessage>
            ) : !areAllItemsValid ? (
              <FieldMessage>{t("errors.invalidItems")}</FieldMessage>
            ) : null}

            {formError ? <FieldMessage>{formError}</FieldMessage> : null}
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="gap-1.5"
              isDisabled={!isDirty || isSaving}
              onPress={handleResetDraft}
            >
              <RotateCcwIcon className="size-4" aria-hidden="true" />
              <span>{t("editor.resetDraft")}</span>
            </Button>

            <Button
              type="button"
              size="lg"
              className="gap-1.5"
              isDisabled={!canSave}
              onPress={handleSave}
            >
              <CheckIcon className="size-4" aria-hidden="true" />
              <span>
                {isSaving ? t("editor.saving") : t("editor.saveChanges")}
              </span>
            </Button>
          </CardFooter>
        </Card>
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1 text-start">
          <div className="flex items-center gap-2">
            <SparklesIcon className="size-4 text-primary" aria-hidden="true" />
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              {t("gallery.title")}
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("gallery.subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {BUDGET_PRESETS.map((preset) => (
            <Card key={preset.id} className="justify-between gap-4">
              <CardHeader className="gap-2 text-start">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-mono text-base tabular-nums">
                    {preset.ratio}
                  </CardTitle>
                  <Badge variant="outline">
                    {t("gallery.bucketCount", { count: preset.items.length })}
                  </Badge>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {tPresets(`items.${preset.id}.name`)}
                </p>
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
              </CardHeader>

              <CardContent className="flex flex-col gap-3 text-start">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {tPresets(`items.${preset.id}.bestFor`)}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {preset.items.map((item) => (
                    <Badge
                      key={item.id}
                      variant="secondary"
                      className="text-[11px]"
                    >
                      {tPresets(`items.${preset.id}.items.${item.id}.name`)} ·{" "}
                      {item.percentageBps / 100}%
                    </Badge>
                  ))}
                </div>
              </CardContent>

              <CardFooter className="border-t border-border/70 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  isDisabled={isSaving}
                  onPress={() => handleApplyPreset(preset)}
                >
                  {t("gallery.applyPreset")}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
