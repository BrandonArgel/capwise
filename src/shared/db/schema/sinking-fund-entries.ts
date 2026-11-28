import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  index,
  pgTable,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { accounts, sinkingFunds } from "./accounts";
import { userOwned } from "./auth";
import { budgetPeriods } from "./budgets";
import { recordStatusEnum, sinkingFundEntryTypeEnum } from "./enums";
import { createdAtColumn, uuidId } from "./helpers";
import { transactions } from "./transactions";

export const sinkingFundEntries = pgTable(
  "sinking_fund_entries",
  {
    ...uuidId(),
    ...userOwned(),
    sinkingFundId: uuid("sinking_fund_id")
      .notNull()
      .references(() => sinkingFunds.id, { onDelete: "restrict" }),
    budgetPeriodId: uuid("budget_period_id").references(
      () => budgetPeriods.id,
      {
        onDelete: "restrict",
      },
    ),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    accountId: uuid("account_id").references(() => accounts.id, {
      onDelete: "set null",
    }),
    entryType: sinkingFundEntryTypeEnum("entry_type").notNull(),
    status: recordStatusEnum("status").notNull().default("active"),
    signedAmount: bigint("signed_amount", { mode: "number" }).notNull(),
    note: text("note"),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    ...createdAtColumn(),
  },
  (table) => [
    index("idx_sfe_user_fund_active")
      .on(table.userId, table.sinkingFundId)
      .where(sql`${table.status} = 'active'`),
    index("idx_sfe_transaction_id")
      .on(table.transactionId)
      .where(sql`${table.transactionId} IS NOT NULL`),
    index("idx_sfe_account_id")
      .on(table.accountId)
      .where(sql`${table.accountId} IS NOT NULL`),
    check(
      "chk_sfe_sign_by_type",
      sql`(
        (${table.entryType} IN ('allocation', 'expense_refund') AND ${table.signedAmount} > 0)
        OR (${table.entryType} IN ('release', 'expense_draw') AND ${table.signedAmount} < 0)
      )`,
    ),
    check(
      "chk_sfe_tx_required_for_expense_events",
      sql`${table.entryType} NOT IN ('expense_draw', 'expense_refund') OR ${table.transactionId} IS NOT NULL`,
    ),
  ],
);
