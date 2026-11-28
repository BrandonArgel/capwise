"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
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
  isHardMoneyParseError,
  type MoneyParseError,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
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

  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [name, setName] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [dueDay, setDueDay] = useState<number | null>(null);

  const [nameTouched, setNameTouched] = useState(false);
  const [amountTouched, setAmountTouched] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setNameTouched(false);
    setAmountTouched(false);
    setHasAttemptedSubmit(false);
    setFormError(null);

    if (editingExpense) {
      setCategoryId(editingExpense.categoryId);
      setName(editingExpense.name);
      setAmountInput(
        formatMinorUnitsForInput(
          editingExpense.amountMinorUnits,
          minorUnits,
          locale,
        ),
      );
      setDueDay(editingExpense.dueDay);
      return;
    }

    setCategoryId(defaultCategoryId);
    setName("");
    setAmountInput("");
    setDueDay(null);
  }, [isOpen, editingExpense, defaultCategoryId, minorUnits, locale]);

  const trimmedName = name.trim();
  const nameErrorKey =
    trimmedName.length === 0
      ? "name_required"
      : trimmedName.length > 80
        ? "name_too_long"
        : null;
  const visibleNameError =
    nameErrorKey && (nameTouched || hasAttemptedSubmit) ? nameErrorKey : null;

  const parsedAmount = parseMoneyInputToMinorUnits(
    amountInput,
    minorUnits,
    locale,
    { allowZero: false },
  );
  const visibleAmountError: MoneyParseError | null = parsedAmount.ok
    ? null
    : isHardMoneyParseError(parsedAmount) || amountTouched || hasAttemptedSubmit
      ? parsedAmount.error
      : null;

  const hasValidationError =
    categoryId.length === 0 || nameErrorKey !== null || !parsedAmount.ok;

  function resolveMoneyError(error: MoneyParseError): string {
    if (error === "invalid") {
      return tMoney("invalid", { example: sampleExample });
    }
    if (error === "no_decimals_allowed") {
      return tMoney("no_decimals_allowed", { currencyCode });
    }
    if (error === "too_many_decimals") {
      return tMoney("too_many_decimals", { currencyCode, minorUnits });
    }
    return tMoney(error);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setHasAttemptedSubmit(true);
    setFormError(null);

    if (hasValidationError || !parsedAmount.ok) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result =
        isEditing && editingExpense
          ? await updateFixedExpenseAction(editingExpense.id, {
              categoryId,
              name: trimmedName,
              amountMinorUnits: parsedAmount.minorUnitsAmount,
              dueDay,
            })
          : await createFixedExpenseAction({
              categoryId,
              name: trimmedName,
              amountMinorUnits: parsedAmount.minorUnitsAmount,
              dueDay,
            });

      if (!result.ok) {
        setFormError(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.save_failed"),
        );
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
      setFormError(t("errors.save_failed"));
    } finally {
      setIsSubmitting(false);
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

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1.5">
          <Select
            aria-label={t("fixedExpenses.fields.category")}
            value={categoryId}
            isDisabled={isSubmitting}
            className="w-full"
            onChange={(nextKey) => {
              if (typeof nextKey === "string") {
                setCategoryId(nextKey);
                setFormError(null);
              }
            }}
          >
            <FieldLabel>{t("fixedExpenses.fields.category")}</FieldLabel>
            <SelectTrigger className="mt-1.5 h-10 w-full">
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
        </div>

        <TextField
          name="name"
          aria-label={t("fixedExpenses.fields.name")}
          value={name}
          isRequired
          isDisabled={isSubmitting}
          isInvalid={visibleNameError !== null}
          onChange={(nextValue) => {
            setName(nextValue);
            setFormError(null);
          }}
          onBlur={() => setNameTouched(true)}
        >
          <FieldLabel>{t("fixedExpenses.fields.name")}</FieldLabel>
          <InputGroup>
            <TextInput
              placeholder={t("fixedExpenses.fields.namePlaceholder")}
            />
          </InputGroup>
          {visibleNameError ? (
            <FieldMessage>{t(`errors.${visibleNameError}`)}</FieldMessage>
          ) : null}
        </TextField>

        <TextField
          name="amount"
          aria-label={t("fixedExpenses.fields.amount")}
          value={amountInput}
          isRequired
          isDisabled={isSubmitting}
          isInvalid={visibleAmountError !== null}
          onChange={(nextValue) => {
            setAmountInput(nextValue);
            setFormError(null);
          }}
          onBlur={() => {
            setAmountTouched(true);
            if (parsedAmount.ok) {
              setAmountInput(
                formatMinorUnitsForInput(
                  parsedAmount.minorUnitsAmount,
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
          {parsedAmount.ok ? (
            <FieldDescription>
              {t("fixedExpenses.fields.amountPreview", {
                formatted: formatMinorUnitsAsCurrency(
                  parsedAmount.minorUnitsAmount,
                  currencyCode,
                  locale,
                ),
              })}
            </FieldDescription>
          ) : null}
          {visibleAmountError ? (
            <FieldMessage>{resolveMoneyError(visibleAmountError)}</FieldMessage>
          ) : null}
        </TextField>

        <div className="flex flex-col gap-1.5">
          <FieldLabel>{t("fixedExpenses.fields.dueDay")}</FieldLabel>
          <DayOfMonthPicker
            value={dueDay}
            onChange={(nextDay) => {
              setDueDay(nextDay);
              setFormError(null);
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

        {formError ? <FieldMessage>{formError}</FieldMessage> : null}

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
          <Button
            type="submit"
            size="lg"
            isDisabled={isSubmitting || hasValidationError}
          >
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
