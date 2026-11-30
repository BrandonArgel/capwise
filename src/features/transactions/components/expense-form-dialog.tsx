"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { WalletIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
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
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { resolveMoneyParseErrorMessage } from "@/shared/i18n/money-error-message";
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

interface ExpenseFormValues {
  accountId: string;
  categoryId: string;
  description: string;
  amount: string;
  occurredAt: string;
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

function buildInitialExpenseValues(
  firstAccountId: string,
  defaultCategoryId: string,
  prefillFixedExpense: FixedExpenseDto | null,
  periodStartDate: string,
  periodEndDate: string,
  minorUnits: ReturnType<typeof getCurrencyMinorUnits>,
  locale: Locale,
): ExpenseFormValues {
  const defaultDate = clampIsoDateToRange(
    getTodayUtcIsoDate(),
    periodStartDate,
    periodEndDate,
  );

  if (prefillFixedExpense) {
    return {
      accountId: firstAccountId,
      categoryId: prefillFixedExpense.categoryId,
      description: prefillFixedExpense.name,
      amount: formatMinorUnitsForInput(
        prefillFixedExpense.amountMinorUnits,
        minorUnits,
        locale,
      ),
      occurredAt: defaultDate,
    };
  }

  return {
    accountId: firstAccountId,
    categoryId: defaultCategoryId,
    description: "",
    amount: "",
    occurredAt: defaultDate,
  };
}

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
  const firstAccountId = accounts[0]?.id ?? "";
  const hasEligibleAccounts = accounts.length > 0;

  const formSchema = useMemo(
    () =>
      z
        .object({
          accountId: z
            .string()
            .min(1, { error: t("errors.account_not_found") }),
          categoryId: z
            .string()
            .min(1, { error: t("errors.category_not_found") }),
          description: z
            .string()
            .trim()
            .min(1, { error: t("errors.description_required") })
            .max(120, { error: t("errors.description_too_long") }),
          amount: z.string(),
          occurredAt: z.string(),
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

          if (!isValidIsoCalendarDate(values.occurredAt)) {
            ctx.addIssue({
              code: "custom",
              path: ["occurredAt"],
              message: t("errors.invalid_date"),
            });
          } else if (
            values.occurredAt < periodStartDate ||
            values.occurredAt > periodEndDate
          ) {
            ctx.addIssue({
              code: "custom",
              path: ["occurredAt"],
              message: t("errors.outside_active_period"),
            });
          }
        }),
    [
      currencyCode,
      locale,
      minorUnits,
      periodEndDate,
      periodStartDate,
      sampleExample,
      t,
      tMoney,
    ],
  );

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialExpenseValues(
      firstAccountId,
      defaultCategoryId,
      prefillFixedExpense,
      periodStartDate,
      periodEndDate,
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
      buildInitialExpenseValues(
        firstAccountId,
        defaultCategoryId,
        prefillFixedExpense,
        periodStartDate,
        periodEndDate,
        minorUnits,
        locale,
      ),
    );
  }, [
    isOpen,
    firstAccountId,
    defaultCategoryId,
    prefillFixedExpense,
    periodStartDate,
    periodEndDate,
    minorUnits,
    locale,
    form,
  ]);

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

  async function onSubmit(values: ExpenseFormValues) {
    clearRootError();

    if (!hasEligibleAccounts) {
      form.setError("root", {
        type: "validation",
        message: t("errors.account_not_found"),
      });
      return;
    }

    const parsedAmount = parseMoneyInputToMinorUnits(
      values.amount,
      minorUnits,
      locale,
      { allowZero: false },
    );
    if (!parsedAmount.ok) {
      return;
    }

    const trimmedDescription = values.description.trim();

    try {
      const result = await createExpenseAction({
        accountId: values.accountId,
        categoryId: values.categoryId,
        amountMinorUnits: parsedAmount.minorUnitsAmount,
        description: trimmedDescription,
        occurredAt: values.occurredAt,
        fixedExpenseId: prefillFixedExpense?.id ?? null,
      });

      if (!result.ok) {
        if (result.errorCode === "UNAUTHORIZED") {
          form.setError("root", {
            type: "server",
            message: tCommon("errors.unauthorized"),
          });
          return;
        }
        const mappedKey = DOMAIN_ERROR_KEY_MAP[result.errorCode];
        form.setError("root", {
          type: "server",
          message: mappedKey
            ? t(`errors.${mappedKey}`)
            : t("errors.save_failed"),
        });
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

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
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
          <Controller
            control={form.control}
            name="accountId"
            render={({ field, fieldState }) => (
              <div className="flex flex-col gap-1.5">
                <Select
                  aria-label={t("fields.account")}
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
                  <FieldLabel>{t("fields.account")}</FieldLabel>
                  <SelectTrigger className="h-10 w-full">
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
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </div>
            )}
          />
        )}

        <Controller
          control={form.control}
          name="categoryId"
          render={({ field, fieldState }) => (
            <div className="flex flex-col gap-1.5">
              <Select
                aria-label={t("fields.category")}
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
                <FieldLabel>{t("fields.category")}</FieldLabel>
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
          name="amount"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fields.amount")}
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
              {parsedAmountPreview.ok ? (
                <FieldDescription>
                  {t("fields.amountPreview", {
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
          name="description"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fields.description")}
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
              <FieldLabel>{t("fields.description")}</FieldLabel>
              <InputGroup>
                <TextInput placeholder={t("fields.descriptionPlaceholder")} />
              </InputGroup>
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        <Controller
          control={form.control}
          name="occurredAt"
          render={({ field, fieldState }) => (
            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t("fields.date")}</FieldLabel>
              <DatePicker
                ariaLabel={t("fields.date")}
                value={field.value}
                minValue={periodStartDate}
                maxValue={periodEndDate}
                locale={locale}
                placeholder={t("fields.datePlaceholder")}
                isDisabled={isSubmitting}
                isInvalid={Boolean(fieldState.error)}
                onChange={(nextIsoDate) => {
                  field.onChange(nextIsoDate);
                  field.onBlur();
                  clearRootError();
                }}
              />
              <p className="text-start text-xs text-muted-foreground">
                {t("fields.dateHint", {
                  start: periodStartDate,
                  end: periodEndDate,
                })}
              </p>
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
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
          <Button
            type="submit"
            size="lg"
            isDisabled={isSubmitting || !hasEligibleAccounts}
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
