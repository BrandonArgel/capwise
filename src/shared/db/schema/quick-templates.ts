import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  pgTable,
  smallint,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { accounts, sinkingFunds } from "./accounts";
import { userOwned } from "./auth";
import { budgetCategories } from "./budgets";
import { timestamps, uuidId } from "./helpers";

export const quickExpenseTemplates = pgTable(
  "quick_expense_templates",
  {
    ...uuidId(),
    ...userOwned(),
    name: text("name").notNull(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    categoryId: uuid("category_id").references(() => budgetCategories.id, {
      onDelete: "restrict",
    }),
    sinkingFundId: uuid("sinking_fund_id").references(() => sinkingFunds.id, {
      onDelete: "restrict",
    }),
    amount: bigint("amount", { mode: "number" }).notNull(),
    note: text("note"),
    sortOrder: smallint("sort_order").notNull().default(0),
    ...timestamps(),
  },
  (table) => [
    index("idx_qet_user_sort").on(table.userId, table.sortOrder),
    check("chk_qet_amount_positive", sql`${table.amount} > 0`),
    check(
      "chk_qet_category_or_fund",
      sql`NOT (${table.categoryId} IS NOT NULL AND ${table.sinkingFundId} IS NOT NULL)`,
    ),
  ],
);
