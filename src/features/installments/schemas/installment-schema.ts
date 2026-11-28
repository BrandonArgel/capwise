import { z } from "zod";
import type { MonthlyProjectionPointDto } from "@/features/installments/lib/installment-math";
import {
  getTodayUtcIsoDate,
  ISO_DATE_REGEX,
  isValidIsoCalendarDate,
} from "@/features/transactions/schemas/expense-schema";
import {
  type CurrencyCode,
  MAX_MONEY_MINOR_UNITS,
} from "@/shared/i18n/currencies";

export const MIN_INSTALLMENTS = 2;
export const MAX_INSTALLMENTS = 60;
export const COMMON_INSTALLMENT_COUNTS = [3, 6, 9, 12, 18, 24] as const;

export const createInstallmentPlanSchema = z
  .object({
    accountId: z.uuid({ error: "invalid_account" }),
    categoryId: z.uuid({ error: "invalid_category" }).nullable().optional(),
    description: z
      .string()
      .trim()
      .min(1, { error: "description_required" })
      .max(120, { error: "description_too_long" }),
    totalAmountMinorUnits: z
      .number()
      .int({ error: "invalid_amount" })
      .min(1, { error: "amount_positive" })
      .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" }),
    totalInstallments: z
      .number()
      .int({ error: "invalid_installments" })
      .min(MIN_INSTALLMENTS, { error: "min_installments" })
      .max(MAX_INSTALLMENTS, { error: "max_installments" }),
    paidInstallments: z
      .number()
      .int({ error: "invalid_paid_installments" })
      .min(0, { error: "paid_installments_negative" })
      .default(0),
    purchaseDate: z
      .string()
      .regex(ISO_DATE_REGEX, { error: "invalid_date" })
      .refine(isValidIsoCalendarDate, { error: "invalid_date" })
      .default(() => getTodayUtcIsoDate()),
  })
  .refine((data) => data.paidInstallments < data.totalInstallments, {
    message: "paid_must_be_less_than_total",
    path: ["paidInstallments"],
  });

export const installmentPlanIdSchema = z.object({
  id: z.uuid({ error: "invalid_installment_plan_id" }),
});

export const patchInstallmentPlanSchema = z.object({
  action: z.enum(["advance", "settle"]),
});

export type CreateInstallmentPlanInput = z.infer<
  typeof createInstallmentPlanSchema
>;

export type InstallmentDomainErrorCode =
  | "NOT_FOUND"
  | "ACCOUNT_NOT_FOUND"
  | "NOT_CREDIT_CARD"
  | "CATEGORY_NOT_FOUND"
  | "CREDIT_LIMIT_EXCEEDED"
  | "ALREADY_SETTLED"
  | "CONFLICT";

export interface InstallmentPlanDto {
  id: string;
  accountId: string;
  accountName: string;
  accountColor: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  description: string;
  currencyCode: CurrencyCode;
  totalAmountMinorUnits: number;
  totalInstallments: number;
  paidInstallments: number;
  remainingInstallments: number;
  firstInstallmentMinorUnits: number;
  baseInstallmentMinorUnits: number;
  currentInstallmentMinorUnits: number;
  remainingAmountMinorUnits: number;
  paidAmountMinorUnits: number;
  progressPercent: number;
  purchaseDate: string;
  estimatedPayoffMonth: string;
  status: "active" | "settled";
  settledAt: string | null;
  createdAt: string;
}

export interface InstallmentCreditCardOptionDto {
  id: string;
  name: string;
  currencyCode: CurrencyCode;
  currentBalanceMinorUnits: number;
  creditLimitMinorUnits: number;
  availableCreditMinorUnits: number;
  color: string | null;
}

export interface InstallmentCategoryOptionDto {
  id: string;
  name: string;
  color: string | null;
}

export interface InstallmentsOverviewDto {
  plans: InstallmentPlanDto[];
  primaryCurrencyCode: CurrencyCode;
  totalMonthlyCommitmentMinorUnits: number;
  totalRemainingDebtMinorUnits: number;
  activePlansCount: number;
  settledPlansCount: number;
  projection: MonthlyProjectionPointDto[];
  creditCardAccounts: InstallmentCreditCardOptionDto[];
  categories: InstallmentCategoryOptionDto[];
}
