"use client";

import {
  BanknoteIcon,
  CheckIcon,
  CreditCardIcon,
  LandmarkIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ACCOUNT_TYPES,
  type AccountDto,
  type AccountType,
  isSupportedAccountCurrencyCode,
} from "@/features/accounts/schemas/account-schema";
import {
  createAccountAction,
  updateAccountAction,
} from "@/features/accounts/server/actions";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
  ACCENT_COLORS,
  type AccentColor,
  isAccentColor,
} from "@/shared/config/colors";
import {
  type CurrencyCode,
  type CurrencyMinorUnits,
  formatMinorUnitsAsCurrency,
  formatMinorUnitsForInput,
  getCurrencyMinorUnits,
  isHardMoneyParseError,
  type MoneyParseError,
  type MoneyParseResult,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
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
import { Radio, RadioGroup } from "@/shared/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

export interface CurrencySelectOption {
  code: CurrencyCode;
  label: string;
  symbol: string;
  minorUnits: CurrencyMinorUnits;
}

interface AccountFormDialogProps {
  locale: Locale;
  baseCurrency: CurrencyCode;
  currencyOptions: CurrencySelectOption[];
  isOpen: boolean;
  initialType: AccountType;
  editingAccount: AccountDto | null;
  onOpenChange: (open: boolean) => void;
}

const ACCOUNT_TYPE_ICONS: Record<AccountType, typeof BanknoteIcon> = {
  cash: BanknoteIcon,
  debit: LandmarkIcon,
  credit_card: CreditCardIcon,
};

export function AccountFormDialog({
  locale,
  baseCurrency,
  currencyOptions,
  isOpen,
  initialType,
  editingAccount,
  onOpenChange,
}: AccountFormDialogProps) {
  const t = useTranslations("features.accounts");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const isEditing = editingAccount !== null;
  const currencyByCode = new Map<CurrencyCode, CurrencySelectOption>(
    currencyOptions.map((option) => [option.code, option]),
  );

  const [accountType, setAccountType] = useState<AccountType>(initialType);
  const [name, setName] = useState("");
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(baseCurrency);
  const [color, setColor] = useState<AccentColor | null>(null);
  const [initialBalanceInput, setInitialBalanceInput] = useState("");
  const [creditLimitInput, setCreditLimitInput] = useState("");
  const [closingDay, setClosingDay] = useState<number | null>(null);
  const [dueDay, setDueDay] = useState<number | null>(null);

  const [nameTouched, setNameTouched] = useState(false);
  const [balanceTouched, setBalanceTouched] = useState(false);
  const [creditLimitTouched, setCreditLimitTouched] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setNameTouched(false);
    setBalanceTouched(false);
    setCreditLimitTouched(false);
    setHasAttemptedSubmit(false);
    setFormError(null);

    if (editingAccount) {
      const editMinorUnits = getCurrencyMinorUnits(editingAccount.currencyCode);

      setAccountType(editingAccount.type);
      setName(editingAccount.name);
      setCurrencyCode(editingAccount.currencyCode);
      setColor(editingAccount.color);
      setInitialBalanceInput("");
      setCreditLimitInput(
        editingAccount.creditLimitMinorUnits !== null
          ? formatMinorUnitsForInput(
              editingAccount.creditLimitMinorUnits,
              editMinorUnits,
              locale,
            )
          : "",
      );
      setClosingDay(editingAccount.closingDay);
      setDueDay(editingAccount.dueDay);
      return;
    }

    setAccountType(initialType);
    setName("");
    setCurrencyCode(baseCurrency);
    setColor(null);
    setInitialBalanceInput("");
    setCreditLimitInput("");
    setClosingDay(null);
    setDueDay(null);
  }, [isOpen, editingAccount, initialType, baseCurrency, locale]);

  const activeCurrency = currencyByCode.get(currencyCode);
  const minorUnits: CurrencyMinorUnits = activeCurrency?.minorUnits ?? 2;
  const currencySymbol = activeCurrency?.symbol ?? currencyCode;
  const isCreditCard = accountType === "credit_card";

  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const trimmedName = name.trim();
  const nameErrorKey =
    trimmedName.length === 0
      ? "name_required"
      : trimmedName.length > 60
        ? "name_too_long"
        : null;
  const visibleNameError =
    nameErrorKey && (nameTouched || hasAttemptedSubmit) ? nameErrorKey : null;

  const trimmedBalance = initialBalanceInput.trim();
  const parsedBalance: MoneyParseResult =
    trimmedBalance.length === 0
      ? { ok: true, minorUnitsAmount: 0 }
      : parseMoneyInputToMinorUnits(initialBalanceInput, minorUnits, locale, {
          allowZero: true,
        });

  const visibleBalanceError: MoneyParseError | null =
    isEditing || parsedBalance.ok
      ? null
      : isHardMoneyParseError(parsedBalance) ||
          balanceTouched ||
          hasAttemptedSubmit
        ? parsedBalance.error
        : null;

  const parsedCreditLimit = parseMoneyInputToMinorUnits(
    creditLimitInput,
    minorUnits,
    locale,
    { allowZero: false },
  );

  const visibleCreditLimitError: MoneyParseError | null =
    !isCreditCard || parsedCreditLimit.ok
      ? null
      : isHardMoneyParseError(parsedCreditLimit) ||
          creditLimitTouched ||
          hasAttemptedSubmit
        ? parsedCreditLimit.error
        : null;

  const visibleClosingDayError =
    isCreditCard && closingDay === null && hasAttemptedSubmit
      ? "required"
      : null;

  const visibleDueDayError =
    isCreditCard && dueDay === null && hasAttemptedSubmit ? "required" : null;

  const hasValidationError =
    nameErrorKey !== null ||
    (!isEditing && !parsedBalance.ok) ||
    (isCreditCard &&
      (!parsedCreditLimit.ok || closingDay === null || dueDay === null));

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

  function handleMoneyBlur(
    parsed: MoneyParseResult,
    setInput: (next: string) => void,
    isOptionalZero: boolean,
  ) {
    if (!parsed.ok) {
      return;
    }
    if (isOptionalZero && parsed.minorUnitsAmount === 0) {
      return;
    }
    setInput(
      formatMinorUnitsForInput(parsed.minorUnitsAmount, minorUnits, locale),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setHasAttemptedSubmit(true);
    setFormError(null);

    if (hasValidationError || nameErrorKey !== null) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && editingAccount) {
        const result = await updateAccountAction(editingAccount.id, {
          name: trimmedName,
          color,
          ...(isCreditCard &&
          parsedCreditLimit.ok &&
          closingDay !== null &&
          dueDay !== null
            ? {
                creditLimitMinorUnits: parsedCreditLimit.minorUnitsAmount,
                closingDay,
                dueDay,
              }
            : {}),
        });

        if (!result.ok) {
          setFormError(
            result.errorCode === "UNAUTHORIZED"
              ? tCommon("errors.unauthorized")
              : t("errors.save_failed"),
          );
          return;
        }

        toast.success(t("toast.updatedTitle"), {
          description: t("toast.updatedDescription", {
            name: result.data.name,
          }),
        });
        onOpenChange(false);
        router.refresh();
        return;
      }

      if (!parsedBalance.ok) {
        return;
      }

      const payload =
        accountType === "credit_card"
          ? parsedCreditLimit.ok && closingDay !== null && dueDay !== null
            ? {
                type: "credit_card" as const,
                name: trimmedName,
                currencyCode,
                initialBalanceMinorUnits: parsedBalance.minorUnitsAmount,
                color,
                creditLimitMinorUnits: parsedCreditLimit.minorUnitsAmount,
                closingDay,
                dueDay,
              }
            : null
          : {
              type: accountType,
              name: trimmedName,
              currencyCode,
              initialBalanceMinorUnits: parsedBalance.minorUnitsAmount,
              color,
            };

      if (!payload) {
        return;
      }

      const result = await createAccountAction(payload);
      if (!result.ok) {
        setFormError(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.save_failed"),
        );
        return;
      }

      toast.success(t("toast.createdTitle"), {
        description: t("toast.createdDescription", { name: result.data.name }),
      });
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
      className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-lg"
    >
      <DialogHeader className="text-start">
        <DialogTitle>
          {isEditing ? t("actions.editTitle") : t("actions.createTitle")}
        </DialogTitle>
        <DialogDescription>
          {isEditing
            ? t("actions.editDescription")
            : t("actions.createDescription")}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <RadioGroup
          value={accountType}
          isDisabled={isEditing || isSubmitting}
          onChange={(nextValue) => {
            if (
              nextValue === "cash" ||
              nextValue === "debit" ||
              nextValue === "credit_card"
            ) {
              setAccountType(nextValue);
              setFormError(null);
            }
          }}
        >
          <FieldLabel>{t("fields.type")}</FieldLabel>
          <div className="grid grid-cols-3 gap-2">
            {ACCOUNT_TYPES.map((typeOption) => {
              const Icon = ACCOUNT_TYPE_ICONS[typeOption];
              return (
                <Radio
                  key={typeOption}
                  value={typeOption}
                  className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2 py-3 text-center text-xs font-medium transition-colors select-none hover:border-primary/50 hover:bg-accent/40 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/10 data-selected:text-primary data-selected:ring-1 data-selected:ring-primary"
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{t(`types.${typeOption}`)}</span>
                </Radio>
              );
            })}
          </div>
        </RadioGroup>

        <TextField
          name="name"
          aria-label={t("fields.name")}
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
          <FieldLabel>{t("fields.name")}</FieldLabel>
          <InputGroup>
            <TextInput placeholder={t("fields.namePlaceholder")} />
          </InputGroup>
          {visibleNameError ? (
            <FieldMessage>{t(`errors.${visibleNameError}`)}</FieldMessage>
          ) : null}
        </TextField>

        <div className="flex flex-col gap-1.5">
          <Select
            aria-label={t("fields.currency")}
            value={currencyCode}
            isDisabled={isEditing || isSubmitting}
            className="w-full"
            onChange={(nextKey) => {
              if (
                typeof nextKey === "string" &&
                isSupportedAccountCurrencyCode(nextKey)
              ) {
                setCurrencyCode(nextKey);
                setFormError(null);
              }
            }}
          >
            <FieldLabel>{t("fields.currency")}</FieldLabel>
            <SelectTrigger className="mt-1.5 h-10 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {currencyOptions.map((option) => (
                <SelectItem
                  key={option.code}
                  id={option.code}
                  textValue={`${option.code} ${option.label}`}
                >
                  <span className="font-mono font-semibold">{option.code}</span>
                  <span className="truncate text-muted-foreground">
                    {option.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isEditing ? (
            <FieldDescription>{t("fields.currencyLocked")}</FieldDescription>
          ) : null}
        </div>

        {!isEditing ? (
          <TextField
            name="initialBalance"
            aria-label={
              isCreditCard
                ? t("fields.initialDebt")
                : t("fields.initialBalance")
            }
            value={initialBalanceInput}
            isDisabled={isSubmitting}
            isInvalid={visibleBalanceError !== null}
            onChange={(nextValue) => {
              setInitialBalanceInput(nextValue);
              setFormError(null);
            }}
            onBlur={() => {
              setBalanceTouched(true);
              handleMoneyBlur(parsedBalance, setInitialBalanceInput, true);
            }}
          >
            <FieldLabel>
              {isCreditCard
                ? t("fields.initialDebt")
                : t("fields.initialBalance")}
            </FieldLabel>
            <InputGroup>
              <span className="flex h-full shrink-0 items-center border-e border-input bg-muted/40 ps-3 pe-2.5 text-sm font-medium text-muted-foreground select-none">
                {currencySymbol}
              </span>
              <TextInput
                inputMode={minorUnits === 0 ? "numeric" : "decimal"}
                placeholder={formatMinorUnitsForInput(0, minorUnits, locale)}
                dir="ltr"
                className="text-start font-mono tabular-nums"
              />
              <span className="flex h-full shrink-0 items-center ps-2 pe-3 text-xs font-semibold tracking-wide text-muted-foreground select-none">
                {currencyCode}
              </span>
            </InputGroup>
            <FieldDescription>
              {isCreditCard
                ? t("fields.initialDebtDescription")
                : t("fields.initialBalanceDescription")}
            </FieldDescription>
            {parsedBalance.ok && trimmedBalance.length > 0 ? (
              <p className="text-start text-xs font-medium text-foreground">
                {t("fields.amountPreview", {
                  formatted: formatMinorUnitsAsCurrency(
                    parsedBalance.minorUnitsAmount,
                    currencyCode,
                    locale,
                  ),
                })}
              </p>
            ) : null}
            {visibleBalanceError ? (
              <FieldMessage>
                {resolveMoneyError(visibleBalanceError)}
              </FieldMessage>
            ) : null}
          </TextField>
        ) : null}

        {isCreditCard ? (
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/25 p-4">
            <TextField
              name="creditLimit"
              aria-label={t("fields.creditLimit")}
              value={creditLimitInput}
              isRequired
              isDisabled={isSubmitting}
              isInvalid={visibleCreditLimitError !== null}
              onChange={(nextValue) => {
                setCreditLimitInput(nextValue);
                setFormError(null);
              }}
              onBlur={() => {
                setCreditLimitTouched(true);
                handleMoneyBlur(parsedCreditLimit, setCreditLimitInput, false);
              }}
            >
              <FieldLabel>{t("fields.creditLimit")}</FieldLabel>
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
              {parsedCreditLimit.ok ? (
                <p className="text-start text-xs font-medium text-foreground">
                  {t("fields.amountPreview", {
                    formatted: formatMinorUnitsAsCurrency(
                      parsedCreditLimit.minorUnitsAmount,
                      currencyCode,
                      locale,
                    ),
                  })}
                </p>
              ) : null}
              {visibleCreditLimitError ? (
                <FieldMessage>
                  {resolveMoneyError(visibleCreditLimitError)}
                </FieldMessage>
              ) : null}
            </TextField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <FieldLabel>{t("fields.closingDay")}</FieldLabel>
                <DayOfMonthPicker
                  value={closingDay}
                  onChange={(nextDay) => {
                    setClosingDay(nextDay);
                    setFormError(null);
                  }}
                  placeholder={t("fields.dayPlaceholder")}
                  ariaLabel={t("fields.closingDay")}
                  isDisabled={isSubmitting}
                  isInvalid={visibleClosingDayError !== null}
                />
                {visibleClosingDayError ? (
                  <FieldMessage>
                    {t(`errors.${visibleClosingDayError}`)}
                  </FieldMessage>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <FieldLabel>{t("fields.dueDay")}</FieldLabel>
                <DayOfMonthPicker
                  value={dueDay}
                  onChange={(nextDay) => {
                    setDueDay(nextDay);
                    setFormError(null);
                  }}
                  placeholder={t("fields.dayPlaceholder")}
                  ariaLabel={t("fields.dueDay")}
                  isDisabled={isSubmitting}
                  isInvalid={visibleDueDayError !== null}
                />
                {visibleDueDayError ? (
                  <FieldMessage>
                    {t(`errors.${visibleDueDayError}`)}
                  </FieldMessage>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <RadioGroup
          orientation="horizontal"
          value={color ?? "default"}
          isDisabled={isSubmitting}
          onChange={(nextValue) => {
            if (nextValue === "default") {
              setColor(null);
              return;
            }
            if (isAccentColor(nextValue)) {
              setColor(nextValue);
            }
          }}
        >
          <FieldLabel>{t("fields.color")}</FieldLabel>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Radio
              value="default"
              aria-label={t("fields.colorDefault")}
              className="group flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-muted text-muted-foreground transition-transform data-focus-visible:ring-2 data-focus-visible:ring-ring data-selected:scale-110 data-selected:border-foreground data-selected:ring-2 data-selected:ring-foreground/20"
            >
              <span className="sr-only">{t("fields.colorDefault")}</span>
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
              ? isEditing
                ? t("actions.saving")
                : t("actions.creating")
              : isEditing
                ? tCommon("actions.save")
                : t("actions.create")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
