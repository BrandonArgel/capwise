import { z } from "zod";
import {
  type CurrencyCode,
  MAX_MONEY_MINOR_UNITS,
} from "@/shared/i18n/currencies";

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) {
    return false;
  }

  const parts = value.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

export function getTodayUtcIsoDate(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function clampIsoDateToRange(
  isoDate: string,
  minDate: string,
  maxDate: string,
): string {
  if (isoDate < minDate) {
    return minDate;
  }
  if (isoDate > maxDate) {
    return maxDate;
  }
  return isoDate;
}

export const createExpenseSchema = z.object({
  accountId: z.uuid({ error: "invalid_account" }),
  categoryId: z.uuid({ error: "invalid_category" }),
  amountMinorUnits: z
    .number()
    .int({ error: "invalid_amount" })
    .min(1, { error: "amount_positive" })
    .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" }),
  description: z
    .string()
    .trim()
    .min(1, { error: "description_required" })
    .max(120, { error: "description_too_long" }),
  occurredAt: z
    .string()
    .regex(ISO_DATE_REGEX, { error: "invalid_date" })
    .refine(isValidIsoCalendarDate, { error: "invalid_date" })
    .default(() => getTodayUtcIsoDate()),
  fixedExpenseId: z
    .uuid({ error: "invalid_fixed_expense" })
    .nullable()
    .optional(),
});

export const deleteExpenseSchema = z.object({
  transactionId: z.uuid({ error: "invalid_transaction" }),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export type ExpenseDomainErrorCode =
  | "NO_ACTIVE_PERIOD"
  | "ACCOUNT_NOT_FOUND"
  | "CATEGORY_NOT_FOUND"
  | "CURRENCY_MISMATCH"
  | "OUTSIDE_ACTIVE_PERIOD"
  | "FIXED_EXPENSE_NOT_FOUND"
  | "FIXED_EXPENSE_ALREADY_PAID"
  | "INSUFFICIENT_FUNDS"
  | "CREDIT_LIMIT_EXCEEDED"
  | "CONFLICT"
  | "NOT_FOUND";

export interface CreatedExpenseDto {
  id: string;
  accountId: string;
  categoryId: string | null;
  fixedExpenseId: string | null;
  amountMinorUnits: number;
  currencyCode: CurrencyCode;
  occurredOn: string;
  description: string | null;
}
