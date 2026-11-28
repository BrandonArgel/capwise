import { z } from "zod";
import type { BudgetCategoryRole } from "@/features/onboarding/constants/budget-presets";
import {
  type CurrencyCode,
  MAX_MONEY_MINOR_UNITS,
} from "@/shared/i18n/currencies";

const fixedExpenseNameSchema = z
  .string()
  .trim()
  .min(1, { error: "name_required" })
  .max(80, { error: "name_too_long" });

const fixedExpenseAmountSchema = z
  .number()
  .int({ error: "invalid_amount" })
  .min(1, { error: "amount_positive" })
  .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" });

const fixedExpenseDueDaySchema = z
  .number()
  .int({ error: "invalid_day" })
  .min(1, { error: "invalid_day" })
  .max(31, { error: "invalid_day" });

export const createFixedExpenseSchema = z.object({
  name: fixedExpenseNameSchema,
  categoryId: z.uuid({ error: "invalid_category" }),
  amountMinorUnits: fixedExpenseAmountSchema,
  dueDay: fixedExpenseDueDaySchema.nullable().optional(),
});

export const updateFixedExpenseSchema = z.object({
  name: fixedExpenseNameSchema,
  categoryId: z.uuid({ error: "invalid_category" }).optional(),
  amountMinorUnits: fixedExpenseAmountSchema,
  dueDay: fixedExpenseDueDaySchema.nullable().optional(),
});

export const deleteFixedExpenseSchema = z.object({
  fixedExpenseId: z.uuid({ error: "invalid_fixed_expense_id" }),
});

export type CreateFixedExpenseInput = z.infer<typeof createFixedExpenseSchema>;
export type UpdateFixedExpenseInput = z.infer<typeof updateFixedExpenseSchema>;

export interface FixedExpenseDto {
  id: string;
  categoryId: string;
  name: string;
  amountMinorUnits: number;
  dueDay: number | null;
  isActive: boolean;
  isPaidInCurrentPeriod: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetCategoryOverviewDto {
  categoryId: string;
  name: string;
  role: BudgetCategoryRole;
  percentageBps: number;
  allocatedMinorUnits: number;
  spentMinorUnits: number;
  pendingFixedMinorUnits: number;
  activeInstallmentsMinorUnits: number;
  committedMinorUnits: number;
  availableMinorUnits: number;
  utilizationPercent: number;
  progressRatioBps: number;
  color: string;
  fixedExpenses: FixedExpenseDto[];
}

export interface DashboardTransactionDto {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  accountId: string;
  accountName: string;
  fixedExpenseId: string | null;
  amountMinorUnits: number;
  currencyCode: CurrencyCode;
  occurredOn: string;
  note: string | null;
}

interface ActiveBudgetPeriodDto {
  id: string;
  startDate: string;
  endDate: string;
  currencyCode: CurrencyCode;
  incomeMinorUnits: number;
}

export interface DashboardKpisDto {
  incomeMinorUnits: number;
  totalAllocatedMinorUnits: number;
  totalSpentMinorUnits: number;
  totalPendingFixedMinorUnits: number;
  totalActiveInstallmentsMinorUnits: number;
  totalCommittedMinorUnits: number;
  totalAvailableMinorUnits: number;
}

export interface DashboardOverviewDto {
  period: ActiveBudgetPeriodDto | null;
  kpis: DashboardKpisDto;
  categories: BudgetCategoryOverviewDto[];
  recentTransactions: DashboardTransactionDto[];
}
