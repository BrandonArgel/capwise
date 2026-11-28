"use client";

import { useTranslations } from "next-intl";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
  type CurrencyCode,
  type CurrencyMinorUnits,
  formatMinorUnitsAsCurrency,
  formatMinorUnitsForInput,
  type MoneyParseError,
  type MoneyParseResult,
} from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface MonthlyIncomeFieldProps {
  locale: Locale;
  currencyCode: CurrencyCode;
  currencySymbol: string;
  minorUnits: CurrencyMinorUnits;
  value: string;
  parsedIncome: MoneyParseResult;
  error: MoneyParseError | null;
  onChange: (value: string) => void;
  onBlur: () => void;
}

export function MonthlyIncomeField({
  locale,
  currencyCode,
  currencySymbol,
  minorUnits,
  value,
  parsedIncome,
  error,
  onChange,
  onBlur,
}: MonthlyIncomeFieldProps) {
  const t = useTranslations("features.onboarding.income");
  const tMoney = useTranslations("common.errors.money");

  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  function resolveErrorMessage(parseError: MoneyParseError): string {
    if (parseError === "invalid") {
      return tMoney("invalid", { example: sampleExample });
    }
    if (parseError === "no_decimals_allowed") {
      return tMoney("no_decimals_allowed", { currencyCode });
    }
    if (parseError === "too_many_decimals") {
      return tMoney("too_many_decimals", { currencyCode, minorUnits });
    }
    return tMoney(parseError);
  }

  return (
    <TextField
      aria-label={t("label")}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      isInvalid={error !== null}
      isRequired
    >
      <FieldLabel>{t("label")}</FieldLabel>
      <InputGroup>
        <span className="flex h-full shrink-0 items-center border-e border-input bg-muted/40 ps-3 pe-2.5 text-sm font-medium text-muted-foreground select-none">
          {currencySymbol}
        </span>
        <TextInput
          inputMode={minorUnits === 0 ? "numeric" : "decimal"}
          placeholder={`${t("placeholder")} (${sampleExample})`}
          dir="ltr"
          className="text-start font-mono tabular-nums"
        />
        <span className="flex h-full shrink-0 items-center ps-2 pe-3 text-xs font-semibold tracking-wide text-muted-foreground select-none">
          {currencyCode}
        </span>
      </InputGroup>
      <FieldDescription>{t("description")}</FieldDescription>
      {parsedIncome.ok ? (
        <p className="text-start text-xs font-medium text-foreground">
          {t("preview", {
            formatted: formatMinorUnitsAsCurrency(
              parsedIncome.minorUnitsAmount,
              currencyCode,
              locale,
            ),
          })}
        </p>
      ) : null}
      {error ? <FieldMessage>{resolveErrorMessage(error)}</FieldMessage> : null}
    </TextField>
  );
}
