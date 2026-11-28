"use client";

import { WalletIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { AccountDto } from "@/features/accounts/schemas/account-schema";
import type {
  BudgetCategoryOverviewDto,
  FixedExpenseDto,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
  clampIsoDateToRange,
  getTodayUtcIsoDate,
  isValidIsoCalendarDate,
} from "@/features/transactions/schemas/expense-schema";
import {
  createExpenseAction,
  type ExpenseActionErrorCode,
} from "@/features/transactions/server/actions";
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
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { Badge } from "@/shared/ui/badge";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface ExpenseFormDialogProps {
  locale: Locale;
  currencyCode: CurrencyCode;
  periodStartDate: string;
  periodEndDate: string;
  accounts: AccountDto[];
  categories: BudgetCategoryOverviewDto[];
  isOpen: boolean;
  defaultCategoryId: string;
  prefillFixedExpense: FixedExpenseDto | null;
  onOpenChange: (open: boolean) => void;
}

const DOMAIN_ERROR_KEY_MAP: Partial<Record<ExpenseActionErrorCode, string>> = {
  INSUFFICIENT_FUNDS: "insufficient_funds",
  CREDIT_LIMIT_EXCEEDED: "credit_limit_exceeded",
  FIXED_EXPENSE_ALREADY_PAID: "fixed_expense_already_paid",
  CURRENCY_MISMATCH: "currency_mismatch",
  OUTSIDE_ACTIVE_PERIOD: "outside_active_period",
  NO_ACTIVE_PERIOD: "no_active_period",
  ACCOUNT_NOT_FOUND: "account_not_found",
  CATEGORY_NOT_FOUND: "category_not_found",
  FIXED_EXPENSE_NOT_FOUND: "fixed_expense_not_found",
  CONFLICT: "conflict",
};

export function ExpenseFormDialog({
  locale,
  currencyCode,
  periodStartDate,
  periodEndDate,
  accounts,
  categories,
  isOpen,
  defaultCategoryId,
  prefillFixedExpense,
  onOpenChange,
}: ExpenseFormDialogProps) {
  const t = useTranslations("features.transactions");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const currencySymbol = getCurrencySymbol(currencyCode, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [description, setDescription] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [occurredAt, setOccurredAt] = useState(() =>
    clampIsoDateToRange(getTodayUtcIsoDate(), periodStartDate, periodEndDate),
  );

  const [descriptionTouched, setDescriptionTouched] = useState(false);
  const [amountTouched, setAmountTouched] = useState(false);
  const [dateTouched, setDateTouched] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const firstAccountId = accounts[0]?.id ?? "";

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setDescriptionTouched(false);
    setAmountTouched(false);
    setDateTouched(false);
    setHasAttemptedSubmit(false);
    setFormError(null);
    setAccountId(firstAccountId);
    setOccurredAt(
      clampIsoDateToRange(getTodayUtcIsoDate(), periodStartDate, periodEndDate),
    );

    if (prefillFixedExpense) {
      setCategoryId(prefillFixedExpense.categoryId);
      setDescription(prefillFixedExpense.name);
      setAmountInput(
        formatMinorUnitsForInput(
          prefillFixedExpense.amountMinorUnits,
          minorUnits,
          locale,
        ),
      );
      return;
    }

    setCategoryId(defaultCategoryId);
    setDescription("");
    setAmountInput("");
  }, [
    isOpen,
    firstAccountId,
    defaultCategoryId,
    prefillFixedExpense,
    periodStartDate,
    periodEndDate,
    minorUnits,
    locale,
  ]);

  const hasEligibleAccounts = accounts.length > 0;

  const trimmedDescription = description.trim();
  const descriptionErrorKey =
    trimmedDescription.length === 0
      ? "description_required"
      : trimmedDescription.length > 120
        ? "description_too_long"
        : null;
  const visibleDescriptionError =
    descriptionErrorKey && (descriptionTouched || hasAttemptedSubmit)
      ? descriptionErrorKey
      : null;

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

  const dateErrorKey = !isValidIsoCalendarDate(occurredAt)
    ? "invalid_date"
    : occurredAt < periodStartDate || occurredAt > periodEndDate
      ? "outside_active_period"
      : null;
  const visibleDateError =
    dateErrorKey && (dateTouched || hasAttemptedSubmit) ? dateErrorKey : null;

  const hasValidationError =
    !hasEligibleAccounts ||
    accountId.length === 0 ||
    categoryId.length === 0 ||
    descriptionErrorKey !== null ||
    !parsedAmount.ok ||
    dateErrorKey !== null;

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
      const result = await createExpenseAction({
        accountId,
        categoryId,
        amountMinorUnits: parsedAmount.minorUnitsAmount,
        description: trimmedDescription,
        occurredAt,
        fixedExpenseId: prefillFixedExpense?.id ?? null,
      });

      if (!result.ok) {
        if (result.errorCode === "UNAUTHORIZED") {
          setFormError(tCommon("errors.unauthorized"));
          return;
        }
        const mappedKey = DOMAIN_ERROR_KEY_MAP[result.errorCode];
        setFormError(
          mappedKey ? t(`errors.${mappedKey}`) : t("errors.save_failed"),
        );
        return;
      }

      toast.success(
        prefillFixedExpense
          ? t("toast.paidFixedTitle")
          : t("toast.createdTitle"),
        {
          description: t("toast.createdDescription", {
            amount: formatMinorUnitsAsCurrency(
              result.data.amountMinorUnits,
              result.data.currencyCode,
              locale,
            ),
            description: result.data.description ?? trimmedDescription,
          }),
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
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle>
            {prefillFixedExpense
              ? t("expenseDialog.payFixedTitle")
              : t("expenseDialog.createTitle")}
          </DialogTitle>
          {prefillFixedExpense ? (
            <Badge variant="secondary">
              {t("expenseDialog.fixedExpenseBadge")}
            </Badge>
          ) : null}
        </div>
        <DialogDescription>
          {prefillFixedExpense
            ? t("expenseDialog.payFixedDescription", {
                name: prefillFixedExpense.name,
              })
            : t("expenseDialog.createDescription")}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {!hasEligibleAccounts ? (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border bg-muted/30 p-4 text-start">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-foreground">
                {t("noAccounts.title", { currency: currencyCode })}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("noAccounts.description", { currency: currencyCode })}
              </p>
            </div>
            <Link
              href="/accounts"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <WalletIcon className="size-3.5" aria-hidden="true" />
              <span>{t("noAccounts.cta")}</span>
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <Select
              aria-label={t("fields.account")}
              value={accountId}
              isDisabled={isSubmitting}
              className="w-full"
              onChange={(nextKey) => {
                if (typeof nextKey === "string") {
                  setAccountId(nextKey);
                  setFormError(null);
                }
              }}
            >
              <FieldLabel>{t("fields.account")}</FieldLabel>
              <SelectTrigger className="mt-1.5 h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {accounts.map((account) => {
                  const availableMinor =
                    account.type === "credit_card"
                      ? (account.availableCreditMinorUnits ?? 0)
                      : account.currentBalanceMinorUnits;
                  const formattedBalance = formatMinorUnitsAsCurrency(
                    availableMinor,
                    account.currencyCode,
                    locale,
                  );
                  return (
                    <SelectItem
                      key={account.id}
                      id={account.id}
                      textValue={`${account.name} ${formattedBalance}`}
                    >
                      <span className="truncate font-medium">
                        {account.name}
                      </span>
                      <span className="ms-auto font-mono text-xs text-muted-foreground tabular-nums">
                        {formattedBalance}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Select
            aria-label={t("fields.category")}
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
            <FieldLabel>{t("fields.category")}</FieldLabel>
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
          name="amount"
          aria-label={t("fields.amount")}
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
          <FieldLabel>{t("fields.amount")}</FieldLabel>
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
              {t("fields.amountPreview", {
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

        <TextField
          name="description"
          aria-label={t("fields.description")}
          value={description}
          isRequired
          isDisabled={isSubmitting}
          isInvalid={visibleDescriptionError !== null}
          onChange={(nextValue) => {
            setDescription(nextValue);
            setFormError(null);
          }}
          onBlur={() => setDescriptionTouched(true)}
        >
          <FieldLabel>{t("fields.description")}</FieldLabel>
          <InputGroup>
            <TextInput placeholder={t("fields.descriptionPlaceholder")} />
          </InputGroup>
          {visibleDescriptionError ? (
            <FieldMessage>
              {t(`errors.${visibleDescriptionError}`)}
            </FieldMessage>
          ) : null}
        </TextField>

        <div className="flex flex-col gap-1.5">
          <span className="text-start text-sm leading-none font-medium text-foreground">
            {t("fields.date")}
          </span>
          <DatePicker
            ariaLabel={t("fields.date")}
            value={occurredAt}
            minValue={periodStartDate}
            maxValue={periodEndDate}
            locale={locale}
            placeholder={t("fields.datePlaceholder")}
            isDisabled={isSubmitting}
            isInvalid={visibleDateError !== null}
            onChange={(nextIsoDate) => {
              setOccurredAt(nextIsoDate);
              setDateTouched(true);
              setFormError(null);
            }}
          />
          <p className="text-start text-xs text-muted-foreground">
            {t("fields.dateHint", {
              start: periodStartDate,
              end: periodEndDate,
            })}
          </p>
          {visibleDateError ? (
            <FieldMessage>{t(`errors.${visibleDateError}`)}</FieldMessage>
          ) : null}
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
              ? t("actions.saving")
              : prefillFixedExpense
                ? t("actions.confirmPayment")
                : t("actions.saveExpense")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
