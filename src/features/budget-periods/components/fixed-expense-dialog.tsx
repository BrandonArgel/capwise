"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import type {
  BudgetCategoryOverviewDto,
  FixedExpenseDto,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import {
  createFixedExpenseAction,
  updateFixedExpenseAction,
} from "@/features/budget-periods/server/actions";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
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
import { Button } from "@/shared/ui/button";
import { DayOfMonthPicker } from "@/shared/ui/day-of-month-picker";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface FixedExpenseDialogProps {
  locale: Locale;
  currencyCode: CurrencyCode;
  categories: BudgetCategoryOverviewDto[];
  isOpen: boolean;
  defaultCategoryId: string;
  editingExpense: FixedExpenseDto | null;
  onOpenChange: (open: boolean) => void;
}

interface FixedExpenseFormValues {
  categoryId: string;
  name: string;
  amount: string;
  dueDay: number | null;
}

function buildInitialFixedExpenseValues(
  editingExpense: FixedExpenseDto | null,
  defaultCategoryId: string,
  minorUnits: ReturnType<typeof getCurrencyMinorUnits>,
  locale: Locale,
): FixedExpenseFormValues {
  if (editingExpense) {
    return {
      categoryId: editingExpense.categoryId,
      name: editingExpense.name,
      amount: formatMinorUnitsForInput(
        editingExpense.amountMinorUnits,
        minorUnits,
        locale,
      ),
      dueDay: editingExpense.dueDay,
    };
  }

  return {
    categoryId: defaultCategoryId,
    name: "",
    amount: "",
    dueDay: null,
  };
}

export function FixedExpenseDialog({
  locale,
  currencyCode,
  categories,
  isOpen,
  defaultCategoryId,
  editingExpense,
  onOpenChange,
}: FixedExpenseDialogProps) {
  const t = useTranslations("features.budgetPeriods");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const isEditing = editingExpense !== null;
  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const currencySymbol = getCurrencySymbol(currencyCode, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const formSchema = useMemo(
    () =>
      z
        .object({
          categoryId: z.string().min(1),
          name: z
            .string()
            .trim()
            .min(1, { error: t("errors.name_required") })
            .max(80, { error: t("errors.name_too_long") }),
          amount: z.string(),
          dueDay: z.number().int().min(1).max(31).nullable(),
        })
        .superRefine((values, ctx) => {
          const parsedAmount = parseMoneyInputToMinorUnits(
            values.amount,
            minorUnits,
            locale,
            { allowZero: false },
          );
          if (!parsedAmount.ok) {
            ctx.addIssue({
              code: "custom",
              path: ["amount"],
              message: resolveMoneyParseErrorMessage(
                parsedAmount.error,
                tMoney,
                {
                  currencyCode,
                  minorUnits,
                  sampleExample,
                },
              ),
            });
          }
        }),
    [currencyCode, locale, minorUnits, sampleExample, t, tMoney],
  );

  const form = useForm<FixedExpenseFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialFixedExpenseValues(
      editingExpense,
      defaultCategoryId,
      minorUnits,
      locale,
    ),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(
      buildInitialFixedExpenseValues(
        editingExpense,
        defaultCategoryId,
        minorUnits,
        locale,
      ),
    );
  }, [isOpen, editingExpense, defaultCategoryId, minorUnits, locale, form]);

  const watchedAmount = useWatch({ control: form.control, name: "amount" });
  const parsedAmountPreview = parseMoneyInputToMinorUnits(
    watchedAmount ?? "",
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

  async function onSubmit(values: FixedExpenseFormValues) {
    clearRootError();

    const parsedAmount = parseMoneyInputToMinorUnits(
      values.amount,
      minorUnits,
      locale,
      { allowZero: false },
    );
    if (!parsedAmount.ok) {
      return;
    }

    const trimmedName = values.name.trim();

    try {
      const result =
        isEditing && editingExpense
          ? await updateFixedExpenseAction(editingExpense.id, {
              categoryId: values.categoryId,
              name: trimmedName,
              amountMinorUnits: parsedAmount.minorUnitsAmount,
              dueDay: values.dueDay,
            })
          : await createFixedExpenseAction({
              categoryId: values.categoryId,
              name: trimmedName,
              amountMinorUnits: parsedAmount.minorUnitsAmount,
              dueDay: values.dueDay,
            });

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
            ? t("toast.updatedDescription", { name: result.data.name })
            : t("toast.createdDescription", { name: result.data.name }),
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
      className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md"
    >
      <DialogHeader className="text-start">
        <DialogTitle>
          {isEditing
            ? t("fixedExpenses.editTitle")
            : t("fixedExpenses.createTitle")}
        </DialogTitle>
        <DialogDescription>
          {isEditing
            ? t("fixedExpenses.editDescription")
            : t("fixedExpenses.createDescription")}
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Controller
          control={form.control}
          name="categoryId"
          render={({ field, fieldState }) => (
            <div className="flex flex-col gap-1.5">
              <Select
                aria-label={t("fixedExpenses.fields.category")}
                value={field.value}
                isDisabled={isSubmitting}
                isInvalid={Boolean(fieldState.error)}
                className="flex w-full flex-col gap-1.5"
                onChange={(nextKey) => {
                  if (typeof nextKey === "string") {
                    field.onChange(nextKey);
                    clearRootError();
                  }
                }}
              >
                <FieldLabel>{t("fixedExpenses.fields.category")}</FieldLabel>
                <SelectTrigger className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {categories.map((category) => (
                    <SelectItem
                      key={category.categoryId}
                      id={category.categoryId}
                      textValue={category.name}
                    >
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: category.color }}
                      />
                      <span className="truncate">{category.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
            </div>
          )}
        />

        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fixedExpenses.fields.name")}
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
              <FieldLabel>{t("fixedExpenses.fields.name")}</FieldLabel>
              <InputGroup>
                <TextInput
                  placeholder={t("fixedExpenses.fields.namePlaceholder")}
                />
              </InputGroup>
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        <Controller
          control={form.control}
          name="amount"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fixedExpenses.fields.amount")}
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
              <FieldLabel>{t("fixedExpenses.fields.amount")}</FieldLabel>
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
                  {currencyCode}
                </span>
              </InputGroup>
              {parsedAmountPreview.ok ? (
                <FieldDescription>
                  {t("fixedExpenses.fields.amountPreview", {
                    formatted: formatMinorUnitsAsCurrency(
                      parsedAmountPreview.minorUnitsAmount,
                      currencyCode,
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

        <Controller
          control={form.control}
          name="dueDay"
          render={({ field }) => (
            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t("fixedExpenses.fields.dueDay")}</FieldLabel>
              <DayOfMonthPicker
                value={field.value}
                onChange={(nextDay) => {
                  field.onChange(nextDay);
                  clearRootError();
                }}
                allowEmpty
                placeholder={t("fixedExpenses.fields.dueDayPlaceholder")}
                ariaLabel={t("fixedExpenses.fields.dueDay")}
                isDisabled={isSubmitting}
              />
              <FieldDescription>
                {t("fixedExpenses.fields.dueDayHint")}
              </FieldDescription>
            </div>
          )}
        />

        {rootErrorMessage ? (
          <FieldMessage>{rootErrorMessage}</FieldMessage>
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
              ? t("fixedExpenses.actions.saving")
              : isEditing
                ? tCommon("actions.save")
                : t("fixedExpenses.actions.add")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
