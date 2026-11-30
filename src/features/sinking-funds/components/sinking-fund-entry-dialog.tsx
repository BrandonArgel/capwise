"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import type {
  SinkingFundDto,
  SinkingFundEntryType,
  SinkingFundLiquidAccountOptionDto,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import {
  recordSinkingFundEntryAction,
  type SinkingFundActionErrorCode,
} from "@/features/sinking-funds/server/actions";
import { getTodayUtcIsoDate } from "@/features/transactions/schemas/expense-schema";
import {
  formatMinorUnitsAsCurrency,
  formatMinorUnitsForInput,
  getCurrencyMinorUnits,
  getCurrencySymbol,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { resolveMoneyParseErrorMessage } from "@/shared/i18n/money-error-message";
import type { Locale } from "@/shared/i18n/routing";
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

const NO_ACCOUNT_KEY = "__virtual_only__";

interface SinkingFundEntryDialogProps {
  locale: Locale;
  isOpen: boolean;
  fund: SinkingFundDto | null;
  entryType: SinkingFundEntryType;
  liquidAccounts: SinkingFundLiquidAccountOptionDto[];
  onOpenChange: (open: boolean) => void;
}

interface SinkingFundEntryFormValues {
  amount: string;
  accountId: string;
  occurredAt: string;
  note: string;
}

function buildInitialEntryValues(): SinkingFundEntryFormValues {
  return {
    amount: "",
    accountId: NO_ACCOUNT_KEY,
    occurredAt: getTodayUtcIsoDate(),
    note: "",
  };
}

export function SinkingFundEntryDialog({
  locale,
  isOpen,
  fund,
  entryType,
  liquidAccounts,
  onOpenChange,
}: SinkingFundEntryDialogProps) {
  const t = useTranslations("features.sinkingFunds");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const isWithdrawal = entryType === "withdrawal";
  const currencyCode = fund?.currencyCode ?? "USD";
  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const currencySymbol = getCurrencySymbol(currencyCode, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const matchingAccounts = useMemo(
    () =>
      fund
        ? liquidAccounts.filter((acc) => acc.currencyCode === fund.currencyCode)
        : [],
    [fund, liquidAccounts],
  );

  const accountById = useMemo(
    () => new Map(matchingAccounts.map((acc) => [acc.id, acc])),
    [matchingAccounts],
  );

  const formSchema = useMemo(
    () =>
      z
        .object({
          amount: z.string(),
          accountId: z.string(),
          occurredAt: z.string(),
          note: z
            .string()
            .trim()
            .max(120, { error: t("errors.note_too_long") }),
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
            return;
          }

          if (isWithdrawal && fund) {
            const amountBigInt = BigInt(parsedAmount.minorUnitsAmount);
            if (amountBigInt > BigInt(fund.currentAmountMinorUnits)) {
              ctx.addIssue({
                code: "custom",
                path: ["amount"],
                message: t("errors.INSUFFICIENT_FUND_BALANCE"),
              });
              return;
            }

            if (values.accountId !== NO_ACCOUNT_KEY) {
              const selectedAcc = accountById.get(values.accountId);
              if (
                selectedAcc &&
                amountBigInt > BigInt(selectedAcc.currentBalanceMinorUnits)
              ) {
                ctx.addIssue({
                  code: "custom",
                  path: ["amount"],
                  message: t("errors.INSUFFICIENT_FUNDS"),
                });
              }
            }
          }
        }),
    [
      accountById,
      currencyCode,
      fund,
      isWithdrawal,
      locale,
      minorUnits,
      sampleExample,
      t,
      tMoney,
    ],
  );

  const form = useForm<SinkingFundEntryFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialEntryValues(),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(buildInitialEntryValues());
  }, [isOpen, form]);

  const watchedAmount = useWatch({ control: form.control, name: "amount" });
  const watchedAccountId = useWatch({
    control: form.control,
    name: "accountId",
  });

  const parsedAmountPreview = parseMoneyInputToMinorUnits(
    watchedAmount ?? "",
    minorUnits,
    locale,
    { allowZero: false },
  );

  const selectedAccount =
    isWithdrawal && watchedAccountId && watchedAccountId !== NO_ACCOUNT_KEY
      ? (accountById.get(watchedAccountId) ?? null)
      : null;

  const amountBigInt = parsedAmountPreview.ok
    ? BigInt(parsedAmountPreview.minorUnitsAmount)
    : null;

  const exceedsFundBalance =
    isWithdrawal &&
    fund !== null &&
    amountBigInt !== null &&
    amountBigInt > BigInt(fund.currentAmountMinorUnits);

  const exceedsAccountBalance =
    isWithdrawal &&
    selectedAccount !== null &&
    amountBigInt !== null &&
    amountBigInt > BigInt(selectedAccount.currentBalanceMinorUnits);

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  function mapDomainError(code: SinkingFundActionErrorCode): string {
    switch (code) {
      case "UNAUTHORIZED":
        return tCommon("errors.unauthorized");
      case "INSUFFICIENT_FUND_BALANCE":
        return t("errors.INSUFFICIENT_FUND_BALANCE");
      case "INSUFFICIENT_FUNDS":
        return t("errors.INSUFFICIENT_FUNDS");
      case "CURRENCY_MISMATCH":
        return t("errors.CURRENCY_MISMATCH");
      case "ACCOUNT_NOT_FOUND":
        return t("errors.ACCOUNT_NOT_FOUND");
      case "INVALID_ACCOUNT_TYPE":
        return t("errors.INVALID_ACCOUNT_TYPE");
      case "CONFLICT":
        return t("errors.CONFLICT");
      default:
        return t("errors.entry_failed");
    }
  }

  async function onSubmit(values: SinkingFundEntryFormValues) {
    if (!fund) {
      return;
    }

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

    const trimmedNote = values.note.trim();

    try {
      const result = await recordSinkingFundEntryAction({
        sinkingFundId: fund.id,
        type: entryType,
        amountMinorUnits: parsedAmount.minorUnitsAmount,
        accountId:
          isWithdrawal && values.accountId !== NO_ACCOUNT_KEY
            ? values.accountId
            : null,
        note: trimmedNote.length > 0 ? trimmedNote : null,
        occurredAt: values.occurredAt,
      });

      if (!result.ok) {
        form.setError("root", {
          type: "server",
          message: mapDomainError(result.errorCode),
        });
        return;
      }

      toast.success(
        isWithdrawal
          ? t("toast.withdrawalTitle")
          : t("toast.contributionTitle"),
        {
          description: t("toast.entryDescription", {
            amount: formatMinorUnitsAsCurrency(
              parsedAmount.minorUnitsAmount,
              fund.currencyCode,
              locale,
            ),
            name: fund.name,
          }),
        },
      );
      onOpenChange(false);
      router.refresh();
    } catch {
      form.setError("root", {
        type: "server",
        message: t("errors.entry_failed"),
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
          {isWithdrawal
            ? t("entryDialog.withdrawTitle")
            : t("entryDialog.contributeTitle")}
        </DialogTitle>
        <DialogDescription>
          {fund
            ? isWithdrawal
              ? t("entryDialog.withdrawDescription", { name: fund.name })
              : t("entryDialog.contributeDescription", { name: fund.name })
            : null}
        </DialogDescription>
      </DialogHeader>

      {fund ? (
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-muted-foreground">
              {t("entryDialog.currentFundBalance")}
            </span>
            <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                fund.currentAmountMinorUnits,
                fund.currencyCode,
                locale,
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              control={form.control}
              name="amount"
              render={({ field, fieldState }) => (
                <TextField
                  name={field.name}
                  aria-label={t("entryDialog.fields.amount")}
                  value={field.value}
                  isRequired
                  isDisabled={isSubmitting}
                  isInvalid={
                    Boolean(fieldState.error) ||
                    exceedsFundBalance ||
                    exceedsAccountBalance
                  }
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
                  <FieldLabel>{t("entryDialog.fields.amount")}</FieldLabel>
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
                  </InputGroup>
                  {fieldState.error?.message ? (
                    <FieldMessage>{fieldState.error.message}</FieldMessage>
                  ) : exceedsFundBalance ? (
                    <FieldMessage>
                      {t("errors.INSUFFICIENT_FUND_BALANCE")}
                    </FieldMessage>
                  ) : exceedsAccountBalance ? (
                    <FieldMessage>
                      {t("errors.INSUFFICIENT_FUNDS")}
                    </FieldMessage>
                  ) : null}
                </TextField>
              )}
            />

            <Controller
              control={form.control}
              name="occurredAt"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <FieldLabel>{t("entryDialog.fields.date")}</FieldLabel>
                  <DatePicker
                    value={field.value}
                    onChange={(nextDate) => {
                      field.onChange(nextDate);
                      clearRootError();
                    }}
                    locale={locale}
                    ariaLabel={t("entryDialog.fields.date")}
                    isDisabled={isSubmitting}
                  />
                </div>
              )}
            />
          </div>

          {isWithdrawal ? (
            <Controller
              control={form.control}
              name="accountId"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <Select
                    aria-label={t("entryDialog.fields.account")}
                    value={field.value}
                    isDisabled={isSubmitting}
                    className="flex w-full flex-col gap-1.5"
                    onChange={(nextKey) => {
                      if (typeof nextKey === "string") {
                        field.onChange(nextKey);
                        clearRootError();
                        if (
                          form.formState.touchedFields.amount ||
                          form.formState.isSubmitted
                        ) {
                          void form.trigger("amount");
                        }
                      }
                    }}
                  >
                    <FieldLabel>{t("entryDialog.fields.account")}</FieldLabel>
                    <SelectTrigger className="h-10 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      <SelectItem
                        id={NO_ACCOUNT_KEY}
                        textValue={t("entryDialog.noAccountOption")}
                      >
                        {t("entryDialog.noAccountOption")}
                      </SelectItem>
                      {matchingAccounts.map((acc) => (
                        <SelectItem
                          key={acc.id}
                          id={acc.id}
                          textValue={acc.name}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="truncate">{acc.name}</span>
                            <span className="font-mono text-xs text-muted-foreground tabular-nums">
                              {formatMinorUnitsAsCurrency(
                                acc.currentBalanceMinorUnits,
                                acc.currencyCode,
                                locale,
                              )}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    {t("entryDialog.accountHint")}
                  </FieldDescription>
                </div>
              )}
            />
          ) : (
            <p className="text-xs text-muted-foreground">
              {t("entryDialog.contributionVirtualHint")}
            </p>
          )}

          <Controller
            control={form.control}
            name="note"
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                aria-label={t("entryDialog.fields.note")}
                value={field.value}
                isDisabled={isSubmitting}
                isInvalid={Boolean(fieldState.error)}
                onChange={(nextValue) => {
                  field.onChange(nextValue);
                  clearRootError();
                }}
                onBlur={field.onBlur}
              >
                <FieldLabel>{t("entryDialog.fields.note")}</FieldLabel>
                <TextInput
                  placeholder={
                    isWithdrawal
                      ? t("entryDialog.placeholders.withdrawNote")
                      : t("entryDialog.placeholders.contributeNote")
                  }
                  maxLength={120}
                />
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </TextField>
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
            <Button
              type="submit"
              size="lg"
              isDisabled={
                isSubmitting || exceedsFundBalance || exceedsAccountBalance
              }
            >
              {isSubmitting
                ? t("entryDialog.submitting")
                : isWithdrawal
                  ? t("entryDialog.submitWithdraw")
                  : t("entryDialog.submitContribute")}
            </Button>
          </DialogFooter>
        </form>
      ) : null}
    </Dialog>
  );
}
