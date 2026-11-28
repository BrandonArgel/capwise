"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { AccountDto } from "@/features/accounts/schemas/account-schema";
import {
  type PeriodIncomeActionErrorCode,
  updatePeriodIncomeAction,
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

type IncomeMode = "set" | "add";

interface PeriodIncomeDialogProps {
  locale: Locale;
  currencyCode: CurrencyCode;
  currentIncomeMinorUnits: number;
  liquidAccounts: AccountDto[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const NO_ACCOUNT_KEY = "__none__";

const ERROR_KEY_MAP: Partial<Record<PeriodIncomeActionErrorCode, string>> = {
  NO_ACTIVE_PERIOD: "no_active_period",
  AMOUNT_TOO_LARGE: "amount_too_large",
  ACCOUNT_NOT_FOUND: "account_not_found",
  INVALID_ACCOUNT_TYPE: "invalid_account_type",
  CURRENCY_MISMATCH: "currency_mismatch",
  CONFLICT: "conflict",
};

export function PeriodIncomeDialog({
  locale,
  currencyCode,
  currentIncomeMinorUnits,
  liquidAccounts,
  isOpen,
  onOpenChange,
}: PeriodIncomeDialogProps) {
  const t = useTranslations("features.budgetPeriods.incomeDialog");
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

  const [mode, setMode] = useState<IncomeMode>("set");
  const [amountInput, setAmountInput] = useState("");
  const [selectedAccountKey, setSelectedAccountKey] =
    useState<string>(NO_ACCOUNT_KEY);
  const [description, setDescription] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setMode("set");
    setAmountInput(
      formatMinorUnitsForInput(currentIncomeMinorUnits, minorUnits, locale),
    );
    setSelectedAccountKey(NO_ACCOUNT_KEY);
    setDescription("");
    setAmountTouched(false);
    setHasAttemptedSubmit(false);
    setFormError(null);
  }, [isOpen, currentIncomeMinorUnits, minorUnits, locale]);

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

  const trimmedDescription = description.trim();
  const isDescriptionTooLong = trimmedDescription.length > 120;
  const hasValidationError =
    !parsedAmount.ok || (mode === "add" && isDescriptionTooLong);

  const previewNewTotal =
    mode === "add" && parsedAmount.ok
      ? Number(
          BigInt(currentIncomeMinorUnits) +
            BigInt(parsedAmount.minorUnitsAmount),
        )
      : null;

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

  function handleModeChange(nextValue: string) {
    if (nextValue !== "set" && nextValue !== "add") {
      return;
    }
    setMode(nextValue);
    setFormError(null);
    setAmountTouched(false);
    setHasAttemptedSubmit(false);
    if (nextValue === "add") {
      setAmountInput("");
    } else {
      setAmountInput(
        formatMinorUnitsForInput(currentIncomeMinorUnits, minorUnits, locale),
      );
    }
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
      const payload =
        mode === "set"
          ? {
              mode: "set" as const,
              amountMinorUnits: parsedAmount.minorUnitsAmount,
            }
          : {
              mode: "add" as const,
              amountMinorUnits: parsedAmount.minorUnitsAmount,
              accountId:
                selectedAccountKey !== NO_ACCOUNT_KEY
                  ? selectedAccountKey
                  : null,
              description:
                trimmedDescription.length > 0 ? trimmedDescription : null,
            };

      const result = await updatePeriodIncomeAction(payload);
      if (!result.ok) {
        if (result.errorCode === "UNAUTHORIZED") {
          setFormError(tCommon("errors.unauthorized"));
          return;
        }
        const mappedKey = ERROR_KEY_MAP[result.errorCode];
        setFormError(
          mappedKey ? t(`errors.${mappedKey}`) : t("errors.save_failed"),
        );
        return;
      }

      toast.success(
        mode === "set" ? t("toast.updatedTitle") : t("toast.addedTitle"),
        {
          description: t("toast.successDescription", {
            total: formatMinorUnitsAsCurrency(
              result.data.incomeMinorUnits,
              currencyCode,
              locale,
            ),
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
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <RadioGroup
          value={mode}
          isDisabled={isSubmitting}
          onChange={handleModeChange}
        >
          <div className="grid grid-cols-2 gap-2">
            <Radio
              value="set"
              className="flex cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-3 py-2.5 text-center text-xs font-medium transition-colors select-none hover:border-primary/50 hover:bg-accent/40 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/10 data-selected:text-primary data-selected:ring-1 data-selected:ring-primary"
            >
              <span>{t("modes.set")}</span>
            </Radio>
            <Radio
              value="add"
              className="flex cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-3 py-2.5 text-center text-xs font-medium transition-colors select-none hover:border-primary/50 hover:bg-accent/40 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/10 data-selected:text-primary data-selected:ring-1 data-selected:ring-primary"
            >
              <span>{t("modes.add")}</span>
            </Radio>
          </div>
        </RadioGroup>

        <TextField
          name="incomeAmount"
          aria-label={
            mode === "set" ? t("fields.baseAmount") : t("fields.extraAmount")
          }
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
          <FieldLabel>
            {mode === "set" ? t("fields.baseAmount") : t("fields.extraAmount")}
          </FieldLabel>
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
          {previewNewTotal !== null ? (
            <FieldDescription>
              {t("fields.newTotalPreview", {
                total: formatMinorUnitsAsCurrency(
                  previewNewTotal,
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

        {mode === "add" ? (
          <>
            <div className="flex flex-col gap-1.5">
              <Select
                aria-label={t("fields.account")}
                value={selectedAccountKey}
                isDisabled={isSubmitting}
                className="w-full"
                onChange={(nextKey) => {
                  if (typeof nextKey === "string") {
                    setSelectedAccountKey(nextKey);
                    setFormError(null);
                  }
                }}
              >
                <FieldLabel>{t("fields.account")}</FieldLabel>
                <SelectTrigger className="mt-1.5 h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  <SelectItem
                    id={NO_ACCOUNT_KEY}
                    textValue={t("fields.noAccount")}
                  >
                    <span>{t("fields.noAccount")}</span>
                  </SelectItem>
                  {liquidAccounts.map((account) => {
                    const formattedBalance = formatMinorUnitsAsCurrency(
                      account.currentBalanceMinorUnits,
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
              <FieldDescription>{t("fields.accountHint")}</FieldDescription>
            </div>

            <TextField
              name="incomeDescription"
              aria-label={t("fields.description")}
              value={description}
              isDisabled={isSubmitting}
              isInvalid={isDescriptionTooLong}
              onChange={(nextValue) => {
                setDescription(nextValue);
                setFormError(null);
              }}
            >
              <FieldLabel>{t("fields.description")}</FieldLabel>
              <InputGroup>
                <TextInput placeholder={t("fields.descriptionPlaceholder")} />
              </InputGroup>
              {isDescriptionTooLong ? (
                <FieldMessage>{t("errors.description_too_long")}</FieldMessage>
              ) : null}
            </TextField>
          </>
        ) : null}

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
              : mode === "set"
                ? t("actions.update")
                : t("actions.add")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
