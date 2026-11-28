import { pgEnum } from "drizzle-orm/pg-core";

export const accountTypeEnum = pgEnum("account_type", [
  "cash",
  "debit",
  "credit_card",
]);

export const cycleTypeEnum = pgEnum("cycle_type", [
  "weekly",
  "biweekly",
  "fortnightly",
  "monthly",
  "custom",
]);

export const budgetCategoryRoleEnum = pgEnum("budget_category_role", [
  "fixed_costs",
  "savings",
  "investments",
  "guilt_free",
  "custom",
]);

export const budgetPeriodStatusEnum = pgEnum("budget_period_status", [
  "active",
  "closed",
]);

export const sinkingFundStatusEnum = pgEnum("sinking_fund_status", [
  "active",
  "completed",
  "archived",
]);

export const sinkingFundEntryTypeEnum = pgEnum("sinking_fund_entry_type", [
  "allocation",
  "release",
  "expense_draw",
  "expense_refund",
]);

export const installmentPlanStatusEnum = pgEnum("installment_plan_status", [
  "active",
  "settled",
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
  "income",
  "expense",
  "transfer",
  "refund",
]);

export const transactionKindEnum = pgEnum("transaction_kind", [
  "standard",
  "installment",
  "early_payoff",
]);

export const recordStatusEnum = pgEnum("record_status", [
  "active",
  "cancelled",
]);
