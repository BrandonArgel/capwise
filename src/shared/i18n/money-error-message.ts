import type { useTranslations } from "next-intl";
import type {
  CurrencyCode,
  CurrencyMinorUnits,
  MoneyParseError,
} from "@/shared/i18n/currencies";

export type MoneyErrorTranslator = ReturnType<
  typeof useTranslations<"common.errors.money">
>;

/**
 * Maps any `MoneyParseError` to its localized `common.errors.money.*` message.
 */
export function resolveMoneyParseErrorMessage(
  error: MoneyParseError,
  tMoney: MoneyErrorTranslator,
  options: {
    currencyCode: CurrencyCode;
    minorUnits: CurrencyMinorUnits;
    sampleExample: string;
  },
): string {
  switch (error) {
    case "invalid":
      return tMoney("invalid", { example: options.sampleExample });
    case "no_decimals_allowed":
      return tMoney("no_decimals_allowed", {
        currencyCode: options.currencyCode,
      });
    case "too_many_decimals":
      return tMoney("too_many_decimals", {
        currencyCode: options.currencyCode,
        minorUnits: options.minorUnits,
      });
    case "required":
      return tMoney("required");
    case "non_positive":
      return tMoney("non_positive");
    case "too_large":
      return tMoney("too_large");
  }
}
