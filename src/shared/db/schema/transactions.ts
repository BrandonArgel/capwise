import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  check,
  date,
  index,
  pgTable,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { accounts, sinkingFunds } from "./accounts";
import { userOwned } from "./auth";
import { budgetCategories } from "./budgets";
import {
  recordStatusEnum,
  transactionKindEnum,
  transactionTypeEnum,
} from "./enums";
import { fixedExpenses } from "./fixed-expenses";
import { currencyCodeColumn, timestamps, uuidId } from "./helpers";
import { installmentPlans } from "./installments";

export const transactions = pgTable(
  "transactions",
  {
    ...uuidId(),
    ...userOwned(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    destinationAccountId: uuid("destination_account_id").references(
      () => accounts.id,
      { onDelete: "restrict" },
    ),
    categoryId: uuid("category_id").references(() => budgetCategories.id, {
      onDelete: "restrict",
    }),
    sinkingFundId: uuid("sinking_fund_id").references(() => sinkingFunds.id, {
      onDelete: "restrict",
    }),
    fixedExpenseId: uuid("fixed_expense_id").references(
      () => fixedExpenses.id,
      { onDelete: "set null" },
    ),
    installmentPlanId: uuid("installment_plan_id").references(
      () => installmentPlans.id,
      { onDelete: "restrict" },
    ),
    installmentNumber: smallint("installment_number"),
    settledByTransactionId: uuid("settled_by_transaction_id").references(
      (): AnyPgColumn => transactions.id,
      { onDelete: "restrict" },
    ),
    parentTransactionId: uuid("parent_transaction_id").references(
      (): AnyPgColumn => transactions.id,
      { onDelete: "restrict" },
    ),
    transferGroupId: uuid("transfer_group_id"),
    type: transactionTypeEnum("type").notNull(),
    kind: transactionKindEnum("kind").notNull().default("standard"),
    status: recordStatusEnum("status").notNull().default("active"),
    signedAmount: bigint("signed_amount", { mode: "number" }).notNull(),
    destinationAmountMinorUnits: bigint("destination_amount_minor_units", {
      mode: "number",
    }),
    currencyCode: currencyCodeColumn(),
    baseSignedAmount: bigint("base_signed_amount", {
      mode: "number",
    }).notNull(),
    baseCurrencyCode: currencyCodeColumn("base_currency_code"),
    exchangeRateMicros: bigint("exchange_rate_micros", { mode: "number" }),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    note: text("note"),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uq_one_active_early_payoff_per_plan")
      .on(table.installmentPlanId)
      .where(
        sql`${table.kind} = 'early_payoff' AND ${table.status} = 'active'`,
      ),
    uniqueIndex("uq_tx_active_installment_number_per_plan")
      .on(table.installmentPlanId, table.installmentNumber)
      .where(sql`${table.kind} = 'installment' AND ${table.status} = 'active'`),
    index("idx_transactions_account_active_date")
      .on(table.accountId, table.occurredOn)
      .where(sql`${table.status} = 'active'`),
    index("idx_transactions_user_active_date")
      .on(table.userId, table.occurredOn)
      .where(sql`${table.status} = 'active'`),
    index("idx_transactions_plan_status")
      .on(table.installmentPlanId, table.status)
      .where(sql`${table.installmentPlanId} IS NOT NULL`),
    index("idx_transactions_transfer_group")
      .on(table.transferGroupId)
      .where(sql`${table.transferGroupId} IS NOT NULL`),
    index("idx_transactions_fixed_expense")
      .on(table.fixedExpenseId)
      .where(sql`${table.fixedExpenseId} IS NOT NULL`),
    index("idx_transactions_destination_account")
      .on(table.destinationAccountId)
      .where(sql`${table.destinationAccountId} IS NOT NULL`),
    check("chk_tx_nonzero_amount", sql`${table.signedAmount} <> 0`),
    check(
      "chk_tx_sign_by_type",
      sql`(
        (${table.type} = 'expense' AND ${table.signedAmount} < 0)
        OR (${table.type} IN ('income', 'refund') AND ${table.signedAmount} > 0)
        OR (${table.type} = 'transfer')
      )`,
    ),
    check(
      "chk_tx_base_currency_consistency",
      sql`(
        (${table.currencyCode} = ${table.baseCurrencyCode}
          AND ${table.baseSignedAmount} = ${table.signedAmount}
          AND ${table.exchangeRateMicros} IS NULL)
        OR
        (${table.currencyCode} <> ${table.baseCurrencyCode}
          AND ${table.exchangeRateMicros} IS NOT NULL
          AND ${table.exchangeRateMicros} > 0
          AND (
            (${table.signedAmount} > 0 AND ${table.baseSignedAmount} > 0)
            OR (${table.signedAmount} < 0 AND ${table.baseSignedAmount} < 0)
          ))
      )`,
    ),
    check(
      "chk_tx_installment_consistency",
      sql`(
        (${table.kind} = 'standard' AND ${table.installmentPlanId} IS NULL AND ${table.installmentNumber} IS NULL)
        OR (${table.kind} = 'installment' AND ${table.installmentPlanId} IS NOT NULL AND ${table.installmentNumber} >= 1)
        OR (${table.kind} = 'early_payoff' AND ${table.installmentPlanId} IS NOT NULL AND ${table.installmentNumber} IS NULL)
      )`,
    ),
    check(
      "chk_tx_transfer_consistency",
      sql`(
        (${table.type} = 'transfer' AND ${table.transferGroupId} IS NOT NULL AND ${table.kind} = 'standard' AND ${table.sinkingFundId} IS NULL AND ${table.categoryId} IS NULL)
        OR (${table.type} <> 'transfer' AND ${table.transferGroupId} IS NULL)
      )`,
    ),
    check(
      "chk_tx_transfer_destination",
      sql`(${table.type} <> 'transfer' OR (${table.destinationAccountId} IS NOT NULL AND ${table.destinationAccountId} <> ${table.accountId} AND ${table.fixedExpenseId} IS NULL))`,
    ),
    check(
      "chk_tx_destination_amount_positive",
      sql`${table.destinationAmountMinorUnits} IS NULL OR ${table.destinationAmountMinorUnits} > 0`,
    ),
  ],
);
