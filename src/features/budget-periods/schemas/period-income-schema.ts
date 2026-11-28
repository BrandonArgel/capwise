import { z } from "zod";
import { MAX_MONEY_MINOR_UNITS } from "@/shared/i18n/currencies";

const periodIncomeAmountSchema = z
  .number()
  .int({ error: "invalid_amount" })
  .min(1, { error: "amount_positive" })
  .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" });

const setPeriodIncomeSchema = z.object({
  mode: z.literal("set"),
  amountMinorUnits: periodIncomeAmountSchema,
});

const addPeriodIncomeSchema = z.object({
  mode: z.literal("add"),
  amountMinorUnits: periodIncomeAmountSchema,
  accountId: z.uuid({ error: "invalid_account" }).nullable().optional(),
  description: z
    .string()
    .trim()
    .max(120, { error: "description_too_long" })
    .nullable()
    .optional(),
});

export const updatePeriodIncomeSchema = z.discriminatedUnion("mode", [
  setPeriodIncomeSchema,
  addPeriodIncomeSchema,
]);

export type UpdatePeriodIncomeInput = z.infer<typeof updatePeriodIncomeSchema>;

export type UpdatePeriodIncomeErrorCode =
  | "NO_ACTIVE_PERIOD"
  | "AMOUNT_TOO_LARGE"
  | "ACCOUNT_NOT_FOUND"
  | "INVALID_ACCOUNT_TYPE"
  | "CURRENCY_MISMATCH"
  | "CONFLICT";

export interface UpdatePeriodIncomeSummary {
  periodId: string;
  incomeMinorUnits: number;
  allocationCount: number;
}
