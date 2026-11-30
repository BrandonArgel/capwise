"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import type { AccountDto } from "@/features/accounts/schemas/account-schema";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
  getTodayUtcIsoDate,
  isValidIsoCalendarDate,
} from "@/features/transactions/schemas/expense-schema";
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

interface TransferFormValues {
  fromAccountId: string;
  toAccountId: string;
  amount: string;
  destinationAmount: string;
  occurredAt: string;
  description: string;
}

function buildInitialTransferValues(
  accounts: AccountDto[],
  defaultFromAccountId: string | null,
  defaultToAccountId: string | null,
  lockDestination: boolean,
): TransferFormValues {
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
  let initialDestId = "";

  if (lockedDest) {
    initialDestId = lockedDest.id;
  } else if (preferredSource) {
    const validDestinations = active.filter(
      (candidate) => candidate.id !== preferredSource.id,
    );
    const preferredDest = defaultToAccountId
      ? validDestinations.find((dest) => dest.id === defaultToAccountId)
      : validDestinations.find(
          (dest) => dest.currencyCode === preferredSource.currencyCode,
        );
    initialDestId = preferredDest?.id ?? validDestinations[0]?.id ?? "";
  }

  return {
    fromAccountId: initialSourceId,
    toAccountId: initialDestId,
    amount: "",
    destinationAmount: "",
    occurredAt: getTodayUtcIsoDate(),
    description: "",
  };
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

  const activeAccounts = useMemo(
    () => accounts.filter((account) => !account.isArchived),
    [accounts],
  );
  const lockedDestination =
    lockDestination && defaultToAccountId
      ? (activeAccounts.find((account) => account.id === defaultToAccountId) ??
        null)
      : null;

  const eligibleSources = useMemo(
    () =>
      activeAccounts.filter((account) => {
        if (account.type !== "cash" && account.type !== "debit") {
          return false;
        }
        if (lockedDestination) {
          return account.id !== lockedDestination.id;
        }
        return activeAccounts.some((candidate) => candidate.id !== account.id);
      }),
    [activeAccounts, lockedDestination],
  );

  const accountById = useMemo(
    () => new Map(activeAccounts.map((account) => [account.id, account])),
    [activeAccounts],
  );

  const formSchema = useMemo(
    () =>
      z
        .object({
          fromAccountId: z
            .string()
            .min(1, { error: t("errors.ACCOUNT_NOT_FOUND") }),
          toAccountId: z
            .string()
            .min(1, { error: t("errors.ACCOUNT_NOT_FOUND") }),
          amount: z.string(),
          destinationAmount: z.string(),
          occurredAt: z
            .string()
            .refine((value) => isValidIsoCalendarDate(value), {
              error: t("errors.create_failed"),
            }),
          description: z
            .string()
            .trim()
            .max(120, { error: t("errors.description_too_long") }),
        })
        .superRefine((values, ctx) => {
          const source = accountById.get(values.fromAccountId) ?? null;
          const dest = accountById.get(values.toAccountId) ?? null;

          if (!source || !dest) {
            ctx.addIssue({
              code: "custom",
              path: ["fromAccountId"],
              message: t("errors.ACCOUNT_NOT_FOUND"),
            });
            return;
          }

          if (source.id === dest.id) {
            ctx.addIssue({
              code: "custom",
              path: ["toAccountId"],
              message: t("errors.SAME_ACCOUNT"),
            });
            return;
          }

          const srcMinorUnits = getCurrencyMinorUnits(source.currencyCode);
          const dstMinorUnits = getCurrencyMinorUnits(dest.currencyCode);
          const crossCurrency = source.currencyCode !== dest.currencyCode;

          const parsedSrc = parseMoneyInputToMinorUnits(
            values.amount,
            srcMinorUnits,
            locale,
            { allowZero: false },
          );

          if (!parsedSrc.ok) {
            ctx.addIssue({
              code: "custom",
              path: ["amount"],
              message: tMoney(parsedSrc.error),
            });
          } else if (
            BigInt(parsedSrc.minorUnitsAmount) >
            BigInt(source.currentBalanceMinorUnits)
          ) {
            ctx.addIssue({
              code: "custom",
              path: ["amount"],
              message: t("errors.INSUFFICIENT_FUNDS"),
            });
          }

          if (crossCurrency) {
            const parsedDst = parseMoneyInputToMinorUnits(
              values.destinationAmount,
              dstMinorUnits,
              locale,
              { allowZero: false },
            );
            if (!parsedDst.ok) {
              ctx.addIssue({
                code: "custom",
                path: ["destinationAmount"],
                message: tMoney(parsedDst.error),
              });
            } else if (
              dest.type === "credit_card" &&
              BigInt(parsedDst.minorUnitsAmount) > BigInt(dest.debtMinorUnits)
            ) {
              ctx.addIssue({
                code: "custom",
                path: ["destinationAmount"],
                message: t("errors.EXCEEDS_CREDIT_DEBT"),
              });
            }
          } else if (
            parsedSrc.ok &&
            dest.type === "credit_card" &&
            BigInt(parsedSrc.minorUnitsAmount) > BigInt(dest.debtMinorUnits)
          ) {
            ctx.addIssue({
              code: "custom",
              path: ["amount"],
              message: t("errors.EXCEEDS_CREDIT_DEBT"),
            });
          }
        }),
    [accountById, locale, t, tMoney],
  );

  const form = useForm<TransferFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialTransferValues(
      accounts,
      defaultFromAccountId,
      defaultToAccountId,
      lockDestination,
    ),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(
      buildInitialTransferValues(
        accounts,
        defaultFromAccountId,
        defaultToAccountId,
        lockDestination,
      ),
    );
  }, [
    isOpen,
    accounts,
    defaultFromAccountId,
    defaultToAccountId,
    lockDestination,
    form,
  ]);

  const watchedFromId = useWatch({
    control: form.control,
    name: "fromAccountId",
  });
  const watchedToId = useWatch({
    control: form.control,
    name: "toAccountId",
  });
  const watchedAmount = useWatch({ control: form.control, name: "amount" });
  const watchedDestAmount = useWatch({
    control: form.control,
    name: "destinationAmount",
  });

  const selectedSource =
    eligibleSources.find((account) => account.id === watchedFromId) ??
    eligibleSources[0] ??
    null;

  const eligibleDestinations = lockedDestination
    ? [lockedDestination]
    : selectedSource
      ? activeAccounts.filter((account) => account.id !== selectedSource.id)
      : [];

  const selectedDestination =
    eligibleDestinations.find((account) => account.id === watchedToId) ??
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

  const parsedAmountPreview = parseMoneyInputToMinorUnits(
    watchedAmount ?? "",
    minorUnits,
    locale,
  );
  const parsedDestPreview = isCrossCurrency
    ? parseMoneyInputToMinorUnits(
        watchedDestAmount ?? "",
        destMinorUnits,
        locale,
      )
    : null;

  const amountMinorBigInt = parsedAmountPreview.ok
    ? BigInt(parsedAmountPreview.minorUnitsAmount)
    : null;
  const destAmountMinorBigInt =
    isCrossCurrency && parsedDestPreview?.ok
      ? BigInt(parsedDestPreview.minorUnitsAmount)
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

  const impliedRateFormatted =
    isCrossCurrency &&
    parsedAmountPreview.ok &&
    parsedAmountPreview.minorUnitsAmount > 0 &&
    parsedDestPreview?.ok &&
    parsedDestPreview.minorUnitsAmount > 0
      ? (() => {
          const sentMajor =
            parsedAmountPreview.minorUnitsAmount / 10 ** minorUnits;
          const receivedMajor =
            parsedDestPreview.minorUnitsAmount / 10 ** destMinorUnits;
          if (sentMajor <= 0) {
            return null;
          }
          return new Intl.NumberFormat(locale, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 4,
          }).format(receivedMajor / sentMajor);
        })()
      : null;

  const isCardPayment = selectedDestination?.type === "credit_card";
  const hasPayableCreditDebt =
    isCardPayment &&
    selectedDestination !== null &&
    selectedDestination.debtMinorUnits > 0;

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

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
    form.setValue("fromAccountId", nextSourceId, { shouldValidate: true });
    clearRootError();

    if (lockedDestination) {
      form.setValue("toAccountId", lockedDestination.id, {
        shouldValidate: true,
      });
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
      (candidate) => candidate.id === watchedToId,
    );
    if (!stillValid) {
      const sameCurrencyDest = validNextDestinations.find(
        (candidate) => candidate.currencyCode === nextSource.currencyCode,
      );
      form.setValue(
        "toAccountId",
        sameCurrencyDest?.id ?? validNextDestinations[0]?.id ?? "",
        { shouldValidate: true },
      );
      form.setValue("destinationAmount", "");
    }
  }

  function handleFillFullDebt() {
    if (!selectedDestination || selectedDestination.debtMinorUnits <= 0) {
      return;
    }
    if (isCrossCurrency) {
      form.setValue(
        "destinationAmount",
        formatMinorUnitsForInput(
          selectedDestination.debtMinorUnits,
          destMinorUnits,
          locale,
        ),
        { shouldValidate: true, shouldTouch: true },
      );
    } else {
      form.setValue(
        "amount",
        formatMinorUnitsForInput(
          selectedDestination.debtMinorUnits,
          minorUnits,
          locale,
        ),
        { shouldValidate: true, shouldTouch: true },
      );
    }
    clearRootError();
  }

  async function onSubmit(values: TransferFormValues) {
    clearRootError();

    if (!selectedSource || !selectedDestination) {
      form.setError("root", {
        type: "validation",
        message: t("errors.ACCOUNT_NOT_FOUND"),
      });
      return;
    }

    const parsedAmt = parseMoneyInputToMinorUnits(
      values.amount,
      minorUnits,
      locale,
      { allowZero: false },
    );
    const parsedDst = isCrossCurrency
      ? parseMoneyInputToMinorUnits(
          values.destinationAmount,
          destMinorUnits,
          locale,
          { allowZero: false },
        )
      : null;

    if (!parsedAmt.ok || (isCrossCurrency && !parsedDst?.ok)) {
      return;
    }

    const trimmedDescription = values.description.trim();

    try {
      const result = await createTransferAction({
        fromAccountId: selectedSource.id,
        toAccountId: selectedDestination.id,
        amountMinorUnits: parsedAmt.minorUnitsAmount,
        destinationAmountMinorUnits:
          isCrossCurrency && parsedDst?.ok
            ? parsedDst.minorUnitsAmount
            : undefined,
        occurredAt: values.occurredAt,
        description:
          trimmedDescription.length > 0 ? trimmedDescription : undefined,
      });

      if (!result.ok) {
        form.setError("root", {
          type: "server",
          message: mapDomainError(result.errorCode),
        });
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
      form.setError("root", {
        type: "server",
        message: t("errors.create_failed"),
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
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
          noValidate
        >
          <Controller
            control={form.control}
            name="fromAccountId"
            render={({ fieldState }) => (
              <div className="flex flex-col gap-1.5">
                <Select
                  aria-label={t("dialog.fields.fromAccount")}
                  value={selectedSource?.id ?? ""}
                  isDisabled={isSubmitting}
                  isInvalid={Boolean(fieldState.error)}
                  className="flex w-full flex-col gap-1.5"
                  onChange={(nextKey) => {
                    if (typeof nextKey === "string") {
                      handleSourceChange(nextKey);
                    }
                  }}
                >
                  <FieldLabel>{t("dialog.fields.fromAccount")}</FieldLabel>
                  <SelectTrigger className="h-10 w-full">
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
                            {account.name} ({tAccounts(`types.${account.type}`)}
                            )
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
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </div>
            )}
          />

          <Controller
            control={form.control}
            name="toAccountId"
            render={({ field, fieldState }) => (
              <div className="flex flex-col gap-1.5">
                <Select
                  aria-label={t("dialog.fields.toAccount")}
                  value={selectedDestination?.id ?? ""}
                  isDisabled={isSubmitting || lockedDestination !== null}
                  isInvalid={Boolean(fieldState.error)}
                  className="flex w-full flex-col gap-1.5"
                  onChange={(nextKey) => {
                    if (typeof nextKey === "string") {
                      field.onChange(nextKey);
                      form.setValue("destinationAmount", "");
                      clearRootError();
                    }
                  }}
                >
                  <FieldLabel>{t("dialog.fields.toAccount")}</FieldLabel>
                  <SelectTrigger className="h-10 w-full">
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
                            {account.name} ({tAccounts(`types.${account.type}`)}
                            )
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
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </div>
            )}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              control={form.control}
              name="amount"
              render={({ field, fieldState }) => (
                <TextField
                  name={field.name}
                  aria-label={
                    isCrossCurrency
                      ? t("dialog.fields.amountSent", {
                          currency: currencyCode,
                        })
                      : t("dialog.fields.amount")
                  }
                  value={field.value}
                  onChange={(nextValue) => {
                    field.onChange(nextValue);
                    clearRootError();
                  }}
                  onBlur={field.onBlur}
                  isInvalid={
                    Boolean(fieldState.error) ||
                    isInsufficientFunds ||
                    (!isCrossCurrency && isExceedsCreditDebt)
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
                      dir="ltr"
                      className="font-mono tabular-nums"
                    />
                  </InputGroup>
                  {fieldState.error?.message ? (
                    <FieldMessage>{fieldState.error.message}</FieldMessage>
                  ) : isInsufficientFunds ? (
                    <FieldMessage>
                      {t("errors.INSUFFICIENT_FUNDS")}
                    </FieldMessage>
                  ) : !isCrossCurrency && isExceedsCreditDebt ? (
                    <FieldMessage>
                      {t("errors.EXCEEDS_CREDIT_DEBT")}
                    </FieldMessage>
                  ) : null}
                </TextField>
              )}
            />

            {isCrossCurrency ? (
              <Controller
                control={form.control}
                name="destinationAmount"
                render={({ field, fieldState }) => (
                  <TextField
                    name={field.name}
                    aria-label={t("dialog.fields.amountReceived", {
                      currency: destCurrencyCode,
                    })}
                    value={field.value}
                    onChange={(nextValue) => {
                      field.onChange(nextValue);
                      clearRootError();
                    }}
                    onBlur={field.onBlur}
                    isInvalid={Boolean(fieldState.error) || isExceedsCreditDebt}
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
                        dir="ltr"
                        className="font-mono tabular-nums"
                      />
                    </InputGroup>
                    {fieldState.error?.message ? (
                      <FieldMessage>{fieldState.error.message}</FieldMessage>
                    ) : isExceedsCreditDebt ? (
                      <FieldMessage>
                        {t("errors.EXCEEDS_CREDIT_DEBT")}
                      </FieldMessage>
                    ) : null}
                  </TextField>
                )}
              />
            ) : (
              <Controller
                control={form.control}
                name="occurredAt"
                render={({ field }) => (
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel>{t("dialog.fields.date")}</FieldLabel>
                    <DatePicker
                      value={field.value}
                      onChange={(nextDate) => {
                        field.onChange(nextDate);
                        clearRootError();
                      }}
                      locale={locale}
                      ariaLabel={t("dialog.fields.date")}
                      isDisabled={isSubmitting}
                    />
                  </div>
                )}
              />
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
            <Controller
              control={form.control}
              name="occurredAt"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <FieldLabel>{t("dialog.fields.date")}</FieldLabel>
                  <DatePicker
                    value={field.value}
                    onChange={(nextDate) => {
                      field.onChange(nextDate);
                      clearRootError();
                    }}
                    locale={locale}
                    ariaLabel={t("dialog.fields.date")}
                    isDisabled={isSubmitting}
                  />
                </div>
              )}
            />
          ) : null}

          <Controller
            control={form.control}
            name="description"
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                aria-label={t("dialog.fields.description")}
                value={field.value}
                onChange={(nextValue) => {
                  field.onChange(nextValue);
                  clearRootError();
                }}
                onBlur={field.onBlur}
                isInvalid={Boolean(fieldState.error)}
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
