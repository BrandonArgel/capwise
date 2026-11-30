import { z } from "zod";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import { APR_MAX_BPS } from "@/features/debts/lib/debt-payoff-simulator";
import {
  type CurrencyCode,
  MAX_MONEY_MINOR_UNITS,
} from "@/shared/i18n/currencies";

const currencyCodeSchema = z
  .string()
  .refine(
    (value): value is CurrencyCode => isSupportedAccountCurrencyCode(value),
    { error: "invalid_currency" },
  );

const lenderSchema = z
  .string()
  .trim()
  .max(80, { error: "lender_too_long" })
  .nullable()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

export const debtIdSchema = z.object({
  debtId: z.uuid({ error: "invalid_debt_id" }),
});

export const creditCardAccountIdSchema = z.object({
  accountId: z.uuid({ error: "invalid_account_id" }),
});

export const createDebtSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "name_required" })
    .max(80, { error: "name_too_long" }),
  lender: lenderSchema,
  currencyCode: currencyCodeSchema,
  balanceMinorUnits: z
    .number()
    .int({ error: "invalid_balance" })
    .min(0, { error: "invalid_balance" })
    .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" }),
  minimumPaymentMinorUnits: z
    .number()
    .int({ error: "invalid_minimum_payment" })
    .min(1, { error: "minimum_payment_positive" })
    .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" }),
  interestRateBps: z
    .number()
    .int({ error: "invalid_interest_rate" })
    .min(0, { error: "invalid_interest_rate" })
    .max(APR_MAX_BPS, { error: "interest_rate_too_high" })
    .default(0),
  dueDay: z
    .number()
    .int({ error: "invalid_due_day" })
    .min(1, { error: "invalid_due_day" })
    .max(31, { error: "invalid_due_day" })
    .nullable()
    .optional(),
});

export const updateDebtSchema = createDebtSchema;

export const recordDebtPaymentSchema = z.object({
  amountMinorUnits: z
    .number()
    .int({ error: "invalid_amount" })
    .min(1, { error: "amount_positive" })
    .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" }),
});

export const updateCreditCardDebtTermsSchema = z.object({
  interestRateBps: z
    .number()
    .int({ error: "invalid_interest_rate" })
    .min(0, { error: "invalid_interest_rate" })
    .max(APR_MAX_BPS, { error: "interest_rate_too_high" }),
  minimumPaymentMinorUnits: z
    .number()
    .int({ error: "invalid_minimum_payment" })
    .min(1, { error: "minimum_payment_positive" })
    .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" })
    .nullable(),
});

export type CreateDebtInput = z.infer<typeof createDebtSchema>;
export type UpdateDebtInput = z.infer<typeof updateDebtSchema>;
export type RecordDebtPaymentInput = z.infer<typeof recordDebtPaymentSchema>;
export type UpdateCreditCardDebtTermsInput = z.infer<
  typeof updateCreditCardDebtTermsSchema
>;

export type DebtDomainErrorCode = "NOT_FOUND" | "ALREADY_PAID_OFF";

export interface StandaloneDebtDto {
  kind: "loan";
  id: string;
  name: string;
  lender: string | null;
  currencyCode: CurrencyCode;
  balanceMinorUnits: number;
  minimumPaymentMinorUnits: number;
  interestRateBps: number;
  dueDay: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreditCardDebtDto {
  kind: "credit_card";
  id: string;
  name: string;
  currencyCode: CurrencyCode;
  balanceMinorUnits: number;
  creditLimitMinorUnits: number | null;
  minimumPaymentMinorUnits: number;
  hasConfiguredMinimumPayment: boolean;
  interestRateBps: number;
  dueDay: number | null;
}

export interface DebtsOverviewDto {
  baseCurrency: CurrencyCode;
  standaloneDebts: StandaloneDebtDto[];
  creditCardDebts: CreditCardDebtDto[];
  currencies: CurrencyCode[];
  suggestedBudgetByCurrency: Partial<Record<CurrencyCode, number>>;
}
