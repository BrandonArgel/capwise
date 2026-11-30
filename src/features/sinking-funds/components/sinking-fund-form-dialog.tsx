"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import type {
  SinkingFundCategoryOptionDto,
  SinkingFundDto,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import {
  createSinkingFundAction,
  updateSinkingFundAction,
} from "@/features/sinking-funds/server/actions";
import {
  ACCENT_COLORS,
  type AccentColor,
  isAccentColor,
} from "@/shared/config/colors";
import {
  type CurrencyCode,
  formatMinorUnitsAsCurrency,
  formatMinorUnitsForInput,
  getCurrencyMinorUnits,
  getCurrencySymbol,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { resolveMoneyParseErrorMessage } from "@/shared/i18n/money-error-message";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { DatePicker } from "@/shared/ui/date-picker";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { Radio, RadioGroup } from "@/shared/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

const NO_CATEGORY_KEY = "__none__";

interface SinkingFundFormDialogProps {
  locale: Locale;
  currencyCode: CurrencyCode;
  isOpen: boolean;
  editingFund: SinkingFundDto | null;
  categories: SinkingFundCategoryOptionDto[];
  onOpenChange: (open: boolean) => void;
}

interface SinkingFundFormValues {
  name: string;
  targetAmount: string;
  targetDate: string;
  categoryId: string;
  color: AccentColor | null;
}

function buildInitialFundValues(
  editingFund: SinkingFundDto | null,
  locale: Locale,
): SinkingFundFormValues {
  if (editingFund) {
    const editMinorUnits = getCurrencyMinorUnits(editingFund.currencyCode);
    return {
      name: editingFund.name,
      targetAmount: formatMinorUnitsForInput(
        editingFund.targetAmountMinorUnits,
        editMinorUnits,
        locale,
      ),
      targetDate: editingFund.targetDate ?? "",
      categoryId: editingFund.categoryId ?? NO_CATEGORY_KEY,
      color: editingFund.color,
    };
  }

  return {
    name: "",
    targetAmount: "",
    targetDate: "",
    categoryId: NO_CATEGORY_KEY,
    color: null,
  };
}

export function SinkingFundFormDialog({
  locale,
  currencyCode,
  isOpen,
  editingFund,
  categories,
  onOpenChange,
}: SinkingFundFormDialogProps) {
  const t = useTranslations("features.sinkingFunds");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const isEditing = editingFund !== null;
  const activeCurrency = editingFund?.currencyCode ?? currencyCode;
  const minorUnits = getCurrencyMinorUnits(activeCurrency);
  const currencySymbol = getCurrencySymbol(activeCurrency, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(activeCurrency, minorUnits),
    minorUnits,
    locale,
  );

  const formSchema = useMemo(
    () =>
      z
        .object({
          name: z
            .string()
            .trim()
            .min(1, { error: t("errors.name_required") })
            .max(80, { error: t("errors.name_too_long") }),
          targetAmount: z.string(),
          targetDate: z.string(),
          categoryId: z.string(),
          color: z.custom<AccentColor | null>(
            (value) => value === null || isAccentColor(String(value)),
          ),
        })
        .superRefine((values, ctx) => {
          const parsedTarget = parseMoneyInputToMinorUnits(
            values.targetAmount,
            minorUnits,
            locale,
            { allowZero: false },
          );
          if (!parsedTarget.ok) {
            ctx.addIssue({
              code: "custom",
              path: ["targetAmount"],
              message: resolveMoneyParseErrorMessage(
                parsedTarget.error,
                tMoney,
                {
                  currencyCode: activeCurrency,
                  minorUnits,
                  sampleExample,
                },
              ),
            });
          }
        }),
    [activeCurrency, locale, minorUnits, sampleExample, t, tMoney],
  );

  const form = useForm<SinkingFundFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialFundValues(editingFund, locale),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(buildInitialFundValues(editingFund, locale));
  }, [isOpen, editingFund, locale, form]);

  const watchedTargetAmount = useWatch({
    control: form.control,
    name: "targetAmount",
  });
  const parsedTargetPreview = parseMoneyInputToMinorUnits(
    watchedTargetAmount ?? "",
    minorUnits,
    locale,
    { allowZero: false },
  );

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function onSubmit(values: SinkingFundFormValues) {
    clearRootError();

    const parsedTarget = parseMoneyInputToMinorUnits(
      values.targetAmount,
      minorUnits,
      locale,
      { allowZero: false },
    );
    if (!parsedTarget.ok) {
      return;
    }

    const trimmedName = values.name.trim();

    try {
      const payload = {
        name: trimmedName,
        targetAmountMinorUnits: parsedTarget.minorUnitsAmount,
        targetDate: values.targetDate.length > 0 ? values.targetDate : null,
        categoryId:
          values.categoryId === NO_CATEGORY_KEY ? null : values.categoryId,
        color: values.color,
      };

      const result =
        isEditing && editingFund
          ? await updateSinkingFundAction(editingFund.id, payload)
          : await createSinkingFundAction(payload);

      if (!result.ok) {
        form.setError("root", {
          type: "server",
          message:
            result.errorCode === "UNAUTHORIZED"
              ? tCommon("errors.unauthorized")
              : t("errors.save_failed"),
        });
        return;
      }

      toast.success(
        isEditing ? t("toast.updatedTitle") : t("toast.createdTitle"),
        {
          description: isEditing
            ? t("toast.updatedDescription", { name: trimmedName })
            : t("toast.createdDescription", { name: trimmedName }),
        },
      );
      onOpenChange(false);
      router.refresh();
    } catch {
      form.setError("root", {
        type: "server",
        message: t("errors.save_failed"),
      });
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!isSubmitting) {
          onOpenChange(open);
        }
      }}
      className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-lg"
    >
      <DialogHeader className="text-start">
        <DialogTitle>
          {isEditing ? t("fundDialog.editTitle") : t("fundDialog.createTitle")}
        </DialogTitle>
        <DialogDescription>
          {isEditing
            ? t("fundDialog.editDescription")
            : t("fundDialog.createDescription")}
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fundDialog.fields.name")}
              value={field.value}
              isRequired
              isDisabled={isSubmitting}
              isInvalid={Boolean(fieldState.error)}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearRootError();
              }}
              onBlur={field.onBlur}
            >
              <FieldLabel>{t("fundDialog.fields.name")}</FieldLabel>
              <TextInput
                placeholder={t("fundDialog.placeholders.name")}
                maxLength={80}
              />
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        <Controller
          control={form.control}
          name="targetAmount"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fundDialog.fields.targetAmount")}
              value={field.value}
              isRequired
              isDisabled={isSubmitting}
              isInvalid={Boolean(fieldState.error)}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearRootError();
              }}
              onBlur={() => {
                field.onBlur();
                const parsed = parseMoneyInputToMinorUnits(
                  field.value,
                  minorUnits,
                  locale,
                  { allowZero: false },
                );
                if (parsed.ok) {
                  field.onChange(
                    formatMinorUnitsForInput(
                      parsed.minorUnitsAmount,
                      minorUnits,
                      locale,
                    ),
                  );
                }
              }}
            >
              <FieldLabel>{t("fundDialog.fields.targetAmount")}</FieldLabel>
              <InputGroup>
                <span className="flex h-full shrink-0 items-center border-e border-input bg-muted/40 ps-3 pe-2.5 text-sm font-medium text-muted-foreground select-none">
                  {currencySymbol}
                </span>
                <TextInput
                  inputMode={minorUnits === 0 ? "numeric" : "decimal"}
                  placeholder={sampleExample}
                  dir="ltr"
                  className="text-start font-mono tabular-nums"
                />
                <span className="flex h-full shrink-0 items-center ps-2 pe-3 text-xs font-semibold tracking-wide text-muted-foreground select-none">
                  {activeCurrency}
                </span>
              </InputGroup>
              {parsedTargetPreview.ok ? (
                <FieldDescription>
                  {t("fundDialog.targetPreview", {
                    formatted: formatMinorUnitsAsCurrency(
                      parsedTargetPreview.minorUnitsAmount,
                      activeCurrency,
                      locale,
                    ),
                  })}
                </FieldDescription>
              ) : null}
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="targetDate"
            render={({ field }) => (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel>{t("fundDialog.fields.targetDate")}</FieldLabel>
                  {field.value.length > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 gap-1 px-1.5 text-xs text-muted-foreground"
                      isDisabled={isSubmitting}
                      onPress={() => field.onChange("")}
                    >
                      <XIcon className="size-3" aria-hidden="true" />
                      <span>{t("fundDialog.clearDate")}</span>
                    </Button>
                  ) : null}
                </div>
                <DatePicker
                  value={field.value}
                  onChange={field.onChange}
                  locale={locale}
                  placeholder={t("fundDialog.placeholders.targetDate")}
                  ariaLabel={t("fundDialog.fields.targetDate")}
                  isDisabled={isSubmitting}
                />
                <FieldDescription>
                  {t("fundDialog.targetDateHint")}
                </FieldDescription>
              </div>
            )}
          />

          <Controller
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <div className="flex flex-col gap-1.5">
                <Select
                  aria-label={t("fundDialog.fields.category")}
                  value={field.value}
                  isDisabled={isSubmitting}
                  className="flex w-full flex-col gap-1.5"
                  onChange={(nextKey) => {
                    if (typeof nextKey === "string") {
                      field.onChange(nextKey);
                    }
                  }}
                >
                  <FieldLabel>{t("fundDialog.fields.category")}</FieldLabel>
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    <SelectItem
                      id={NO_CATEGORY_KEY}
                      textValue={t("fundDialog.noCategoryOption")}
                    >
                      {t("fundDialog.noCategoryOption")}
                    </SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} id={cat.id} textValue={cat.name}>
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                cat.color ?? "var(--color-muted-foreground)",
                            }}
                          />
                          <span className="truncate">{cat.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          />
        </div>

        <Controller
          control={form.control}
          name="color"
          render={({ field }) => (
            <RadioGroup
              orientation="horizontal"
              value={field.value ?? "default"}
              isDisabled={isSubmitting}
              onChange={(nextValue) => {
                if (nextValue === "default") {
                  field.onChange(null);
                  return;
                }
                if (isAccentColor(nextValue)) {
                  field.onChange(nextValue);
                }
              }}
            >
              <FieldLabel>{t("fundDialog.fields.color")}</FieldLabel>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Radio
                  value="default"
                  aria-label={t("fundDialog.colorDefault")}
                  className="group flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-muted text-muted-foreground transition-transform data-focus-visible:ring-2 data-focus-visible:ring-ring data-selected:scale-110 data-selected:border-foreground data-selected:ring-2 data-selected:ring-foreground/20"
                >
                  <span className="sr-only">
                    {t("fundDialog.colorDefault")}
                  </span>
                  <CheckIcon
                    aria-hidden="true"
                    className="hidden size-3.5 text-foreground group-data-selected:block"
                  />
                </Radio>
                {ACCENT_COLORS.map((swatch) => (
                  <Radio
                    key={swatch.key}
                    value={swatch.key}
                    aria-label={swatch.label}
                    className={cn(
                      "group flex size-7 cursor-pointer items-center justify-center rounded-full transition-transform data-focus-visible:ring-2 data-focus-visible:ring-ring data-selected:scale-110 data-selected:ring-2 data-selected:ring-foreground/40",
                      swatch.previewClass,
                    )}
                  >
                    <span className="sr-only">{swatch.label}</span>
                    <CheckIcon
                      aria-hidden="true"
                      className="hidden size-3.5 text-white group-data-selected:block"
                    />
                  </Radio>
                ))}
              </div>
            </RadioGroup>
          )}
        />

        {rootErrorMessage ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {rootErrorMessage}
          </p>
        ) : null}

        <DialogFooter className="-mx-6 -mb-6 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            size="lg"
            isDisabled={isSubmitting}
            onPress={() => onOpenChange(false)}
          >
            {tCommon("actions.cancel")}
          </Button>
          <Button type="submit" size="lg" isDisabled={isSubmitting}>
            {isSubmitting
              ? t("fundDialog.saving")
              : isEditing
                ? tCommon("actions.save")
                : t("fundDialog.create")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
