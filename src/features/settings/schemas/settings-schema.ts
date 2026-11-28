import { z } from "zod";
import { SUPPORTED_COUNTRIES } from "@/shared/i18n/countries";
import type { CurrencyCode } from "@/shared/i18n/currencies";

const TWO_DECIMAL_CURRENCY_LIST = Array.from(
  new Set(
    SUPPORTED_COUNTRIES.filter((country) => country.minorUnits === 2).map(
      (country) => country.currencyCode,
    ),
  ),
) as [CurrencyCode, ...CurrencyCode[]];

export const SUPPORTED_TWO_DECIMAL_CURRENCIES = TWO_DECIMAL_CURRENCY_LIST;

const TWO_DECIMAL_CURRENCY_SET = new Set<string>(TWO_DECIMAL_CURRENCY_LIST);

export function isSupportedTwoDecimalCurrency(
  value: string | null | undefined,
): value is CurrencyCode {
  return typeof value === "string" && TWO_DECIMAL_CURRENCY_SET.has(value);
}

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "name_required" })
    .max(80, { error: "name_too_long" }),
});

export const updateFinancialPreferencesSchema = z.object({
  baseCurrency: z
    .string()
    .refine(
      (value): value is CurrencyCode => isSupportedTwoDecimalCurrency(value),
      { error: "invalid_currency" },
    ),
  budgetCycleStartDay: z
    .number()
    .int({ error: "invalid_cycle_day" })
    .min(1, { error: "invalid_cycle_day" })
    .max(31, { error: "invalid_cycle_day" }),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: "current_password_required" }),
    newPassword: z
      .string()
      .min(8, { error: "new_password_min" })
      .max(128, { error: "new_password_max" }),
    confirmPassword: z.string().min(1, { error: "confirm_password_required" }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "passwords_mismatch",
    path: ["confirmPassword"],
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateFinancialPreferencesInput = z.infer<
  typeof updateFinancialPreferencesSchema
>;

export interface SettingsCurrencyOptionDto {
  code: CurrencyCode;
  label: string;
  symbol: string;
}

export interface LinkedAuthAccountDto {
  id: string;
  providerId: string;
}

export interface SettingsOverviewDto {
  name: string;
  email: string;
  emailVerified: boolean;
  baseCurrency: CurrencyCode;
  budgetCycleStartDay: number;
  hasFinancialData: boolean;
  hasPasswordAccount: boolean;
  linkedProviders: string[];
  linkedAccounts: LinkedAuthAccountDto[];
}
