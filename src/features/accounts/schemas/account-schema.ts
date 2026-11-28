import { z } from "zod";
import { ACCENT_COLOR_KEYS, type AccentColor } from "@/shared/config/colors";
import { SUPPORTED_COUNTRIES } from "@/shared/i18n/countries";
import {
  type CurrencyCode,
  MAX_MONEY_MINOR_UNITS,
} from "@/shared/i18n/currencies";

export const ACCOUNT_TYPES = ["cash", "debit", "credit_card"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

const UNIQUE_CURRENCY_CODES = Array.from(
  new Set(SUPPORTED_COUNTRIES.map((country) => country.currencyCode)),
) as [CurrencyCode, ...CurrencyCode[]];

export const SUPPORTED_ACCOUNT_CURRENCY_CODES = UNIQUE_CURRENCY_CODES;

const ACCOUNT_CURRENCY_SET = new Set<string>(UNIQUE_CURRENCY_CODES);

export function isSupportedAccountCurrencyCode(
  value: string | null | undefined,
): value is CurrencyCode {
  return typeof value === "string" && ACCOUNT_CURRENCY_SET.has(value);
}

const currencyCodeSchema = z
  .string()
  .refine(
    (value): value is CurrencyCode => isSupportedAccountCurrencyCode(value),
    { error: "invalid_currency" },
  );

const accountNameSchema = z
  .string()
  .trim()
  .min(1, { error: "name_required" })
  .max(60, { error: "name_too_long" });

const sharedAccountFields = {
  name: accountNameSchema,
  currencyCode: currencyCodeSchema,
  initialBalanceMinorUnits: z
    .number()
    .int({ error: "invalid_balance" })
    .min(0, { error: "invalid_balance" })
    .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" }),
  color: z.enum(ACCENT_COLOR_KEYS).nullable().optional(),
};

const dayOfMonthSchema = z
  .number()
  .int({ error: "invalid_day" })
  .min(1, { error: "invalid_day" })
  .max(31, { error: "invalid_day" });

const creditLimitSchema = z
  .number()
  .int({ error: "invalid_credit_limit" })
  .min(1, { error: "credit_limit_positive" })
  .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" });

const cashAccountSchema = z.object({
  type: z.literal("cash"),
  ...sharedAccountFields,
  creditLimitMinorUnits: z.null().optional(),
  closingDay: z.null().optional(),
  dueDay: z.null().optional(),
});

const debitAccountSchema = z.object({
  type: z.literal("debit"),
  ...sharedAccountFields,
  creditLimitMinorUnits: z.null().optional(),
  closingDay: z.null().optional(),
  dueDay: z.null().optional(),
});

const creditCardAccountSchema = z.object({
  type: z.literal("credit_card"),
  ...sharedAccountFields,
  creditLimitMinorUnits: creditLimitSchema,
  closingDay: dayOfMonthSchema,
  dueDay: dayOfMonthSchema,
});

export const createAccountSchema = z.discriminatedUnion("type", [
  cashAccountSchema,
  debitAccountSchema,
  creditCardAccountSchema,
]);

export const updateAccountSchema = z.object({
  name: accountNameSchema,
  color: z.enum(ACCENT_COLOR_KEYS).nullable().optional(),
  creditLimitMinorUnits: creditLimitSchema.nullable().optional(),
  closingDay: dayOfMonthSchema.nullable().optional(),
  dueDay: dayOfMonthSchema.nullable().optional(),
});

export const archiveAccountSchema = z.object({
  accountId: z.uuid({ error: "invalid_account_id" }),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;

export interface AccountDto {
  id: string;
  name: string;
  type: AccountType;
  currencyCode: CurrencyCode;
  currentBalanceMinorUnits: number;
  debtMinorUnits: number;
  creditLimitMinorUnits: number | null;
  availableCreditMinorUnits: number | null;
  utilizationPercent: number | null;
  clampedUtilizationPercent: number | null;
  closingDay: number | null;
  dueDay: number | null;
  color: AccentColor | null;
  canDelete: boolean;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CurrencyAccountSummary {
  currencyCode: CurrencyCode;
  liquidBalanceMinorUnits: number;
  creditDebtMinorUnits: number;
  totalCreditLimitMinorUnits: number;
  availableCreditMinorUnits: number;
  activeAccountCount: number;
}
