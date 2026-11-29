"use client";

import { AlertCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { AccountDto } from "@/features/accounts/schemas/account-schema";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import { getTodayUtcIsoDate } from "@/features/transactions/schemas/expense-schema";
import {
  createTransferAction,
  type TransferActionErrorCode,
} from "@/features/transactions/server/actions";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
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

interface TransferFormDialogProps {
  locale: Locale;
  isOpen: boolean;
  accounts: AccountDto[];
  defaultFromAccountId?: string | null;
  defaultToAccountId?: string | null;
  lockDestination?: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TransferFormDialog({
  locale,
  isOpen,
  accounts,
  defaultFromAccountId = null,
  defaultToAccountId = null,
  lockDestination = false,
  onOpenChange,
}: TransferFormDialogProps) {
  const t = useTranslations("features.transactions.transfers");
  const tAccounts = useTranslations("features.accounts");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const activeAccounts = accounts.filter((account) => !account.isArchived);
  const lockedDestination =
    lockDestination && defaultToAccountId
      ? (activeAccounts.find((account) => account.id === defaultToAccountId) ??
        null)
      : null;

  const eligibleSources = activeAccounts.filter((account) => {
    if (account.type !== "cash" && account.type !== "debit") {
      return false;
    }
    if (lockedDestination) {
      return account.id !== lockedDestination.id;
    }
    return activeAccounts.some((candidate) => candidate.id !== account.id);
  });

  const [fromAccountId, setFromAccountId] = useState<string>("");
  const [toAccountId, setToAccountId] = useState<string>("");
  const [amountInput, setAmountInput] = useState<string>("");
  const [destinationAmountInput, setDestinationAmountInput] =
    useState<string>("");
  const [occurredAt, setOccurredAt] = useState<string>(() =>
    getTodayUtcIsoDate(),
  );
  const [description, setDescription] = useState<string>("");

  const [amountTouched, setAmountTouched] = useState(false);
  const [destinationAmountTouched, setDestinationAmountTouched] =
    useState(false);
  const [descriptionTouched, setDescriptionTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const active = accounts.filter((account) => !account.isArchived);
    const lockedDest =
      lockDestination && defaultToAccountId
        ? (active.find((account) => account.id === defaultToAccountId) ?? null)
        : null;

    const sources = active.filter((account) => {
      if (account.type !== "cash" && account.type !== "debit") {
        return false;
      }
      if (lockedDest) {
        return account.id !== lockedDest.id;
      }
      return active.some((candidate) => candidate.id !== account.id);
    });

    const preferredSource = defaultFromAccountId
      ? (sources.find((source) => source.id === defaultFromAccountId) ??
        sources[0])
      : defaultToAccountId
        ? (sources.find((source) => {
            const dest = active.find(
              (candidate) => candidate.id === defaultToAccountId,
            );
            return (
              dest !== undefined &&
              source.id !== dest.id &&
              source.currencyCode === dest.currencyCode
            );
          }) ??
          sources.find((source) => source.id !== defaultToAccountId) ??
          sources[0])
        : sources[0];

    const initialSourceId = preferredSource?.id ?? "";
    const initialSource = preferredSource ?? null;

    let initialDestId = "";
    if (lockedDest) {
      initialDestId = lockedDest.id;
    } else if (initialSource) {
      const validDestinations = active.filter(
        (candidate) => candidate.id !== initialSource.id,
      );
      const preferredDest = defaultToAccountId
        ? validDestinations.find((dest) => dest.id === defaultToAccountId)
        : validDestinations.find(
            (dest) => dest.currencyCode === initialSource.currencyCode,
          );
      initialDestId = preferredDest?.id ?? validDestinations[0]?.id ?? "";
    }

    setFromAccountId(initialSourceId);
    setToAccountId(initialDestId);
    setAmountInput("");
    setDestinationAmountInput("");
    setOccurredAt(getTodayUtcIsoDate());
    setDescription("");
    setAmountTouched(false);
    setDestinationAmountTouched(false);
    setDescriptionTouched(false);
    setFormError(null);
  }, [
    isOpen,
    accounts,
    defaultFromAccountId,
    defaultToAccountId,
    lockDestination,
  ]);

  const selectedSource =
    eligibleSources.find((account) => account.id === fromAccountId) ??
    eligibleSources[0] ??
    null;

  const eligibleDestinations = lockedDestination
    ? [lockedDestination]
    : selectedSource
      ? activeAccounts.filter((account) => account.id !== selectedSource.id)
      : [];

  const selectedDestination =
    eligibleDestinations.find((account) => account.id === toAccountId) ??
    eligibleDestinations[0] ??
    null;

  const currencyCode =
    selectedSource?.currencyCode ??
    lockedDestination?.currencyCode ??
    DEFAULT_CURRENCY_CODE;
  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const currencySymbol = getCurrencySymbol(currencyCode, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const isCrossCurrency =
    selectedSource !== null &&
    selectedDestination !== null &&
    selectedSource.currencyCode !== selectedDestination.currencyCode;

  const destCurrencyCode = selectedDestination?.currencyCode ?? currencyCode;
  const destMinorUnits = getCurrencyMinorUnits(destCurrencyCode);
  const destCurrencySymbol = getCurrencySymbol(destCurrencyCode, locale);
  const destSampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(destCurrencyCode, destMinorUnits),
    destMinorUnits,
    locale,
  );

  const parsedAmount = parseMoneyInputToMinorUnits(
    amountInput,
    minorUnits,
    locale,
  );
  const parsedDestAmount = isCrossCurrency
    ? parseMoneyInputToMinorUnits(
        destinationAmountInput,
        destMinorUnits,
        locale,
      )
    : null;

  function mapMoneyError(error: MoneyParseError): string {
    return tMoney(error);
  }

  const amountMinorBigInt = parsedAmount.ok
    ? BigInt(parsedAmount.minorUnitsAmount)
    : null;
  const destAmountMinorBigInt =
    isCrossCurrency && parsedDestAmount?.ok
      ? BigInt(parsedDestAmount.minorUnitsAmount)
      : null;

  const isInsufficientFunds =
    amountMinorBigInt !== null &&
    selectedSource !== null &&
    amountMinorBigInt > BigInt(selectedSource.currentBalanceMinorUnits);

  const creditPaymentMinorBigInt = isCrossCurrency
    ? destAmountMinorBigInt
    : amountMinorBigInt;

  const isExceedsCreditDebt =
    creditPaymentMinorBigInt !== null &&
    selectedDestination?.type === "credit_card" &&
    creditPaymentMinorBigInt > BigInt(selectedDestination.debtMinorUnits);

  const amountError =
    amountTouched && !parsedAmount.ok
      ? mapMoneyError(parsedAmount.error)
      : amountTouched && parsedAmount.ok && parsedAmount.minorUnitsAmount <= 0
        ? tMoney("non_positive")
        : isInsufficientFunds
          ? t("errors.INSUFFICIENT_FUNDS")
          : !isCrossCurrency && isExceedsCreditDebt
            ? t("errors.EXCEEDS_CREDIT_DEBT")
            : null;

  const destinationAmountError =
    isCrossCurrency && parsedDestAmount !== null
      ? destinationAmountTouched && !parsedDestAmount.ok
        ? mapMoneyError(parsedDestAmount.error)
        : destinationAmountTouched &&
            parsedDestAmount.ok &&
            parsedDestAmount.minorUnitsAmount <= 0
          ? tMoney("non_positive")
          : isExceedsCreditDebt
            ? t("errors.EXCEEDS_CREDIT_DEBT")
            : null
      : null;

  const impliedRateFormatted =
    isCrossCurrency &&
    parsedAmount.ok &&
    parsedAmount.minorUnitsAmount > 0 &&
    parsedDestAmount?.ok &&
    parsedDestAmount.minorUnitsAmount > 0
      ? (() => {
          const sentMajor = parsedAmount.minorUnitsAmount / 10 ** minorUnits;
          const receivedMajor =
            parsedDestAmount.minorUnitsAmount / 10 ** destMinorUnits;
          if (sentMajor <= 0) {
            return null;
          }
          return new Intl.NumberFormat(locale, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 4,
          }).format(receivedMajor / sentMajor);
        })()
      : null;

  const trimmedDescription = description.trim();
  const descriptionError =
    descriptionTouched && trimmedDescription.length > 120
      ? t("errors.description_too_long")
      : null;

  const isCardPayment = selectedDestination?.type === "credit_card";
  const hasPayableCreditDebt =
    isCardPayment &&
    selectedDestination !== null &&
    selectedDestination.debtMinorUnits > 0;

  function mapDomainError(code: TransferActionErrorCode): string {
    switch (code) {
      case "UNAUTHORIZED":
        return tCommon("errors.unauthorized");
      case "ACCOUNT_NOT_FOUND":
        return t("errors.ACCOUNT_NOT_FOUND");
      case "SAME_ACCOUNT":
        return t("errors.SAME_ACCOUNT");
      case "INVALID_SOURCE_ACCOUNT":
        return t("errors.INVALID_SOURCE_ACCOUNT");
      case "DESTINATION_AMOUNT_REQUIRED":
        return t("errors.DESTINATION_AMOUNT_REQUIRED");
      case "INSUFFICIENT_FUNDS":
        return t("errors.INSUFFICIENT_FUNDS");
      case "EXCEEDS_CREDIT_DEBT":
        return t("errors.EXCEEDS_CREDIT_DEBT");
      case "CONFLICT":
        return t("errors.CONFLICT");
      default:
        return t("errors.create_failed");
    }
  }

  function handleSourceChange(nextSourceId: string) {
    setFromAccountId(nextSourceId);
    setFormError(null);

    if (lockedDestination) {
      setToAccountId(lockedDestination.id);
      return;
    }

    const nextSource = eligibleSources.find((a) => a.id === nextSourceId);
    if (!nextSource) {
      return;
    }

    const validNextDestinations = activeAccounts.filter(
      (candidate) => candidate.id !== nextSource.id,
    );

    const stillValid = validNextDestinations.some(
      (candidate) => candidate.id === toAccountId,
    );
    if (!stillValid) {
      const sameCurrencyDest = validNextDestinations.find(
        (candidate) => candidate.currencyCode === nextSource.currencyCode,
      );
      setToAccountId(
        sameCurrencyDest?.id ?? validNextDestinations[0]?.id ?? "",
      );
      setDestinationAmountInput("");
      setDestinationAmountTouched(false);
    }
  }

  function handleFillFullDebt() {
    if (!selectedDestination || selectedDestination.debtMinorUnits <= 0) {
      return;
    }
    if (isCrossCurrency) {
      setDestinationAmountInput(
        formatMinorUnitsForInput(
          selectedDestination.debtMinorUnits,
          destMinorUnits,
          locale,
        ),
      );
      setDestinationAmountTouched(true);
    } else {
      setAmountInput(
        formatMinorUnitsForInput(
          selectedDestination.debtMinorUnits,
          minorUnits,
          locale,
        ),
      );
      setAmountTouched(true);
    }
    setFormError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAmountTouched(true);
    if (isCrossCurrency) {
      setDestinationAmountTouched(true);
    }
    setDescriptionTouched(true);
    setFormError(null);

    if (!selectedSource || !selectedDestination) {
      setFormError(t("errors.ACCOUNT_NOT_FOUND"));
      return;
    }

    if (selectedSource.id === selectedDestination.id) {
      setFormError(t("errors.SAME_ACCOUNT"));
      return;
    }

    if (!parsedAmount.ok || parsedAmount.minorUnitsAmount <= 0) {
      return;
    }

    if (
      isCrossCurrency &&
      (!parsedDestAmount?.ok || parsedDestAmount.minorUnitsAmount <= 0)
    ) {
      return;
    }

    if (trimmedDescription.length > 120) {
      return;
    }

    if (isInsufficientFunds) {
      setFormError(t("errors.INSUFFICIENT_FUNDS"));
      return;
    }

    if (isExceedsCreditDebt) {
      setFormError(t("errors.EXCEEDS_CREDIT_DEBT"));
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await createTransferAction({
        fromAccountId: selectedSource.id,
        toAccountId: selectedDestination.id,
        amountMinorUnits: parsedAmount.minorUnitsAmount,
        destinationAmountMinorUnits:
          isCrossCurrency && parsedDestAmount?.ok
            ? parsedDestAmount.minorUnitsAmount
            : undefined,
        occurredAt,
        description:
          trimmedDescription.length > 0 ? trimmedDescription : undefined,
      });

      if (!result.ok) {
        setFormError(mapDomainError(result.errorCode));
        return;
      }

      const sentFormatted = formatMinorUnitsAsCurrency(
        result.data.amountMinorUnits,
        result.data.currencyCode,
        locale,
      );
      const amountDisplay =
        result.data.destinationAmountMinorUnits !== null
          ? `${sentFormatted} → ${formatMinorUnitsAsCurrency(
              result.data.destinationAmountMinorUnits,
              result.data.destinationCurrencyCode,
              locale,
            )}`
          : sentFormatted;

      toast.success(
        isCardPayment ? t("toast.cardPaidTitle") : t("toast.createdTitle"),
        {
          description: t("toast.createdDescription", {
            amount: amountDisplay,
            from: selectedSource.name,
            to: selectedDestination.name,
          }),
        },
      );
      onOpenChange(false);
      router.refresh();
    } catch {
      setFormError(t("errors.create_failed"));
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
          {lockedDestination ? t("dialog.payCardTitle") : t("dialog.title")}
        </DialogTitle>
        <DialogDescription>
          {lockedDestination
            ? t("dialog.payCardDescription", {
                card: lockedDestination.name,
              })
            : t("dialog.description")}
        </DialogDescription>
      </DialogHeader>

      {eligibleSources.length === 0 || eligibleDestinations.length === 0 ? (
        <div className="flex flex-col gap-4 rounded-xl border border-dashed border-border bg-muted/20 p-5 text-start">
          <div className="flex items-start gap-3">
            <AlertCircleIcon
              className="mt-0.5 size-5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-foreground">
                {t("dialog.noEligibleAccountsTitle")}
              </p>
              <p className="text-xs text-muted-foreground">
                {lockedDestination
                  ? t("dialog.noSourceForCurrency", {
                      currency: lockedDestination.currencyCode,
                    })
                  : t("dialog.noEligibleAccountsDescription")}
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              onPress={() => onOpenChange(false)}
            >
              {tCommon("actions.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <Select
              aria-label={t("dialog.fields.fromAccount")}
              value={selectedSource?.id ?? ""}
              isDisabled={isSubmitting}
              className="w-full"
              onChange={(nextKey) => {
                if (typeof nextKey === "string") {
                  handleSourceChange(nextKey);
                }
              }}
            >
              <FieldLabel>{t("dialog.fields.fromAccount")}</FieldLabel>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {eligibleSources.map((account) => (
                  <SelectItem
                    key={account.id}
                    id={account.id}
                    textValue={account.name}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate">
                        {account.name} ({tAccounts(`types.${account.type}`)})
                      </span>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {formatMinorUnitsAsCurrency(
                          account.currentBalanceMinorUnits,
                          account.currencyCode,
                          locale,
                        )}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedSource ? (
              <FieldDescription>
                {t("dialog.availableSourceHint", {
                  amount: formatMinorUnitsAsCurrency(
                    selectedSource.currentBalanceMinorUnits,
                    selectedSource.currencyCode,
                    locale,
                  ),
                })}
              </FieldDescription>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Select
              aria-label={t("dialog.fields.toAccount")}
              value={selectedDestination?.id ?? ""}
              isDisabled={isSubmitting || lockedDestination !== null}
              className="w-full"
              onChange={(nextKey) => {
                if (typeof nextKey === "string") {
                  setToAccountId(nextKey);
                  setDestinationAmountInput("");
                  setDestinationAmountTouched(false);
                  setFormError(null);
                }
              }}
            >
              <FieldLabel>{t("dialog.fields.toAccount")}</FieldLabel>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {eligibleDestinations.map((account) => (
                  <SelectItem
                    key={account.id}
                    id={account.id}
                    textValue={account.name}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate">
                        {account.name} ({tAccounts(`types.${account.type}`)})
                      </span>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {formatMinorUnitsAsCurrency(
                          account.type === "credit_card"
                            ? account.debtMinorUnits
                            : account.currentBalanceMinorUnits,
                          account.currencyCode,
                          locale,
                        )}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedDestination?.type === "credit_card" ? (
              <FieldDescription>
                {t("dialog.cardDebtHint", {
                  debt: formatMinorUnitsAsCurrency(
                    selectedDestination.debtMinorUnits,
                    selectedDestination.currencyCode,
                    locale,
                  ),
                })}
              </FieldDescription>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <TextField
                aria-label={
                  isCrossCurrency
                    ? t("dialog.fields.amountSent", { currency: currencyCode })
                    : t("dialog.fields.amount")
                }
                value={amountInput}
                onChange={(nextValue) => {
                  setAmountInput(nextValue);
                  setFormError(null);
                }}
                onBlur={() => setAmountTouched(true)}
                isInvalid={
                  amountError !== null ||
                  (amountInput.trim().length > 0 &&
                    isHardMoneyParseError(parsedAmount))
                }
                isDisabled={isSubmitting}
              >
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel>
                    {isCrossCurrency
                      ? t("dialog.fields.amountSent", {
                          currency: currencyCode,
                        })
                      : t("dialog.fields.amount")}
                  </FieldLabel>
                  {!isCrossCurrency && hasPayableCreditDebt ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      isDisabled={isSubmitting}
                      onPress={handleFillFullDebt}
                    >
                      {t("dialog.payFullDebt")}
                    </Button>
                  ) : null}
                </div>
                <InputGroup>
                  <span className="ps-3 font-mono text-xs text-muted-foreground select-none">
                    {currencySymbol}
                  </span>
                  <TextInput
                    inputMode={minorUnits === 0 ? "numeric" : "decimal"}
                    placeholder={sampleExample}
                    className="font-mono tabular-nums"
                  />
                </InputGroup>
                {amountError ? (
                  <FieldMessage>{amountError}</FieldMessage>
                ) : null}
              </TextField>
            </div>

            {isCrossCurrency ? (
              <div className="flex flex-col gap-1.5">
                <TextField
                  aria-label={t("dialog.fields.amountReceived", {
                    currency: destCurrencyCode,
                  })}
                  value={destinationAmountInput}
                  onChange={(nextValue) => {
                    setDestinationAmountInput(nextValue);
                    setFormError(null);
                  }}
                  onBlur={() => setDestinationAmountTouched(true)}
                  isInvalid={
                    destinationAmountError !== null ||
                    (destinationAmountInput.trim().length > 0 &&
                      parsedDestAmount !== null &&
                      isHardMoneyParseError(parsedDestAmount))
                  }
                  isDisabled={isSubmitting}
                >
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel>
                      {t("dialog.fields.amountReceived", {
                        currency: destCurrencyCode,
                      })}
                    </FieldLabel>
                    {hasPayableCreditDebt ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        isDisabled={isSubmitting}
                        onPress={handleFillFullDebt}
                      >
                        {t("dialog.payFullDebt")}
                      </Button>
                    ) : null}
                  </div>
                  <InputGroup>
                    <span className="ps-3 font-mono text-xs text-muted-foreground select-none">
                      {destCurrencySymbol}
                    </span>
                    <TextInput
                      inputMode={destMinorUnits === 0 ? "numeric" : "decimal"}
                      placeholder={destSampleExample}
                      className="font-mono tabular-nums"
                    />
                  </InputGroup>
                  {destinationAmountError ? (
                    <FieldMessage>{destinationAmountError}</FieldMessage>
                  ) : null}
                </TextField>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <FieldLabel>{t("dialog.fields.date")}</FieldLabel>
                <DatePicker
                  value={occurredAt}
                  onChange={(nextDate) => {
                    setOccurredAt(nextDate);
                    setFormError(null);
                  }}
                  locale={locale}
                  ariaLabel={t("dialog.fields.date")}
                  isDisabled={isSubmitting}
                />
              </div>
            )}
          </div>

          {isCrossCurrency && impliedRateFormatted ? (
            <p
              dir="ltr"
              className="text-start font-mono text-xs text-muted-foreground tabular-nums"
            >
              {t("dialog.impliedRate", {
                sourceCurrency: currencyCode,
                rate: impliedRateFormatted,
                destinationCurrency: destCurrencyCode,
              })}
            </p>
          ) : null}

          {isCrossCurrency ? (
            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t("dialog.fields.date")}</FieldLabel>
              <DatePicker
                value={occurredAt}
                onChange={(nextDate) => {
                  setOccurredAt(nextDate);
                  setFormError(null);
                }}
                locale={locale}
                ariaLabel={t("dialog.fields.date")}
                isDisabled={isSubmitting}
              />
            </div>
          ) : null}

          <TextField
            aria-label={t("dialog.fields.description")}
            value={description}
            onChange={(nextValue) => {
              setDescription(nextValue);
              setFormError(null);
            }}
            onBlur={() => setDescriptionTouched(true)}
            isInvalid={descriptionError !== null}
            isDisabled={isSubmitting}
          >
            <FieldLabel>{t("dialog.fields.description")}</FieldLabel>
            <TextInput
              placeholder={
                isCardPayment
                  ? t("dialog.placeholders.cardPaymentDescription")
                  : t("dialog.placeholders.transferDescription")
              }
              maxLength={120}
            />
            {descriptionError ? (
              <FieldMessage>{descriptionError}</FieldMessage>
            ) : null}
          </TextField>

          {formError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </p>
          ) : null}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              isDisabled={isSubmitting}
              onPress={() => onOpenChange(false)}
            >
              {tCommon("actions.cancel")}
            </Button>
            <Button
              type="submit"
              isDisabled={
                isSubmitting || isInsufficientFunds || isExceedsCreditDebt
              }
            >
              {isSubmitting
                ? t("dialog.submitting")
                : isCardPayment
                  ? t("dialog.submitPayCard")
                  : t("dialog.submitTransfer")}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
