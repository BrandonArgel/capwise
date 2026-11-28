"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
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
  isHardMoneyParseError,
  type MoneyParseError,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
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

  const matchingAccounts = fund
    ? liquidAccounts.filter((acc) => acc.currencyCode === fund.currencyCode)
    : [];

  const [amountInput, setAmountInput] = useState("");
  const [accountId, setAccountId] = useState<string>(NO_ACCOUNT_KEY);
  const [occurredAt, setOccurredAt] = useState<string>(() =>
    getTodayUtcIsoDate(),
  );
  const [note, setNote] = useState("");

  const [amountTouched, setAmountTouched] = useState(false);
  const [noteTouched, setNoteTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setAmountInput("");
    setAccountId(NO_ACCOUNT_KEY);
    setOccurredAt(getTodayUtcIsoDate());
    setNote("");
    setAmountTouched(false);
    setNoteTouched(false);
    setFormError(null);
  }, [isOpen]);

  const parsedAmount = parseMoneyInputToMinorUnits(
    amountInput,
    minorUnits,
    locale,
    { allowZero: false },
  );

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

  const selectedAccount =
    isWithdrawal && accountId !== NO_ACCOUNT_KEY
      ? (matchingAccounts.find((acc) => acc.id === accountId) ?? null)
      : null;

  const amountBigInt = parsedAmount.ok
    ? BigInt(parsedAmount.minorUnitsAmount)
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

  const visibleAmountError =
    amountTouched && !parsedAmount.ok
      ? resolveMoneyError(parsedAmount.error)
      : exceedsFundBalance
        ? t("errors.INSUFFICIENT_FUND_BALANCE")
        : exceedsAccountBalance
          ? t("errors.INSUFFICIENT_FUNDS")
          : null;

  const trimmedNote = note.trim();
  const noteError =
    noteTouched && trimmedNote.length > 120 ? t("errors.note_too_long") : null;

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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fund || isSubmitting) {
      return;
    }

    setAmountTouched(true);
    setNoteTouched(true);
    setFormError(null);

    if (!parsedAmount.ok || trimmedNote.length > 120) {
      return;
    }

    if (exceedsFundBalance) {
      setFormError(t("errors.INSUFFICIENT_FUND_BALANCE"));
      return;
    }

    if (exceedsAccountBalance) {
      setFormError(t("errors.INSUFFICIENT_FUNDS"));
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await recordSinkingFundEntryAction({
        sinkingFundId: fund.id,
        type: entryType,
        amountMinorUnits: parsedAmount.minorUnitsAmount,
        accountId:
          isWithdrawal && accountId !== NO_ACCOUNT_KEY ? accountId : null,
        note: trimmedNote.length > 0 ? trimmedNote : null,
        occurredAt,
      });

      if (!result.ok) {
        setFormError(mapDomainError(result.errorCode));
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
      setFormError(t("errors.entry_failed"));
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
          onSubmit={handleSubmit}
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
            <TextField
              name="entryAmount"
              aria-label={t("entryDialog.fields.amount")}
              value={amountInput}
              isRequired
              isDisabled={isSubmitting}
              isInvalid={
                visibleAmountError !== null ||
                (amountInput.trim().length > 0 &&
                  isHardMoneyParseError(parsedAmount))
              }
              onChange={(nextValue) => {
                setAmountInput(nextValue);
                setFormError(null);
              }}
              onBlur={() => setAmountTouched(true)}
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
              {visibleAmountError ? (
                <FieldMessage>{visibleAmountError}</FieldMessage>
              ) : null}
            </TextField>

            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t("entryDialog.fields.date")}</FieldLabel>
              <DatePicker
                value={occurredAt}
                onChange={setOccurredAt}
                locale={locale}
                ariaLabel={t("entryDialog.fields.date")}
                isDisabled={isSubmitting}
              />
            </div>
          </div>

          {isWithdrawal ? (
            <div className="flex flex-col gap-1.5">
              <Select
                aria-label={t("entryDialog.fields.account")}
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
                <FieldLabel>{t("entryDialog.fields.account")}</FieldLabel>
                <SelectTrigger className="mt-1.5 h-10 w-full">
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
                    <SelectItem key={acc.id} id={acc.id} textValue={acc.name}>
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
          ) : (
            <p className="text-xs text-muted-foreground">
              {t("entryDialog.contributionVirtualHint")}
            </p>
          )}

          <TextField
            name="note"
            aria-label={t("entryDialog.fields.note")}
            value={note}
            isDisabled={isSubmitting}
            isInvalid={noteError !== null}
            onChange={(nextValue) => {
              setNote(nextValue);
              setFormError(null);
            }}
            onBlur={() => setNoteTouched(true)}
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
            {noteError ? <FieldMessage>{noteError}</FieldMessage> : null}
          </TextField>

          {formError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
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
