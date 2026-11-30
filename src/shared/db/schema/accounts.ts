import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { userOwned } from "./auth";
import { budgetCategories } from "./budgets";
import { accountTypeEnum, sinkingFundStatusEnum } from "./enums";
import { currencyCodeColumn, timestamps, uuidId } from "./helpers";

export const accounts = pgTable(
  "accounts",
  {
    ...uuidId(),
    ...userOwned(),
    name: text("name").notNull(),
    type: accountTypeEnum("type").notNull(),
    currencyCode: currencyCodeColumn(),
    currentBalance: bigint("current_balance", { mode: "number" })
      .notNull()
      .default(0),
    creditLimit: bigint("credit_limit", { mode: "number" }),
    statementClosingDay: smallint("statement_closing_day"),
    paymentDueDay: smallint("payment_due_day"),
    paymentDueOffsetDays: smallint("payment_due_offset_days"),
    interestRateBps: integer("interest_rate_bps").notNull().default(0),
    minimumPaymentMinorUnits: bigint("minimum_payment_minor_units", {
      mode: "number",
    }),
    color: text("color"),
    archivedAt: timestamp("archived_at", { withTimezone: true, mode: "date" }),
    ...timestamps(),
  },
  (table) => [
    index("idx_accounts_user_id").on(table.userId),
    check(
      "chk_accounts_credit_card_fields",
      sql`(
        ${table.type} = 'credit_card'
        AND ${table.creditLimit} IS NOT NULL AND ${table.creditLimit} >= 0
        AND ${table.statementClosingDay} BETWEEN 1 AND 31
        AND ${table.paymentDueOffsetDays} IS NOT NULL AND ${table.paymentDueOffsetDays} > 0
      ) OR (
        ${table.type} <> 'credit_card'
        AND ${table.creditLimit} IS NULL
        AND ${table.statementClosingDay} IS NULL
        AND ${table.paymentDueOffsetDays} IS NULL
      )`,
    ),
    check(
      "chk_accounts_payment_due_day",
      sql`(
        ${table.type} = 'credit_card'
        AND ${table.paymentDueDay} BETWEEN 1 AND 31
      ) OR (
        ${table.type} <> 'credit_card'
        AND ${table.paymentDueDay} IS NULL
      )`,
    ),
    check(
      "chk_accounts_balance_sign",
      sql`(
        ${table.type} = 'credit_card'
        AND ${table.currentBalance} <= 0
      ) OR (
        ${table.type} <> 'credit_card'
        AND ${table.currentBalance} >= 0
      )`,
    ),
    check(
      "chk_accounts_interest_rate_bps_range",
      sql`${table.interestRateBps} >= 0 AND ${table.interestRateBps} <= 100000`,
    ),
    check(
      "chk_accounts_minimum_payment_positive",
      sql`${table.minimumPaymentMinorUnits} IS NULL OR ${table.minimumPaymentMinorUnits} > 0`,
    ),
  ],
);

export const sinkingFunds = pgTable(
  "sinking_funds",
  {
    ...uuidId(),
    ...userOwned(),
    name: text("name").notNull(),
    currencyCode: currencyCodeColumn(),
    targetAmount: bigint("target_amount", { mode: "number" }).notNull(),
    currentAmount: bigint("current_amount", { mode: "number" })
      .notNull()
      .default(0),
    targetDate: date("target_date", { mode: "string" }),
    categoryId: uuid("category_id").references(() => budgetCategories.id, {
      onDelete: "set null",
    }),
    color: text("color"),
    status: sinkingFundStatusEnum("status").notNull().default("active"),
    archivedAt: timestamp("archived_at", { withTimezone: true, mode: "date" }),
    ...timestamps(),
  },
  (table) => [
    index("idx_sinking_funds_user_status").on(table.userId, table.status),
    check("chk_sinking_funds_target_positive", sql`${table.targetAmount} > 0`),
    check(
      "chk_sinking_funds_current_nonnegative",
      sql`${table.currentAmount} >= 0`,
    ),
  ],
);
