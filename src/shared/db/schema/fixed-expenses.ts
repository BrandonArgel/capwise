import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  pgTable,
  smallint,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { userOwned } from "./auth";
import { budgetCategories } from "./budgets";
import { timestamps, uuidId } from "./helpers";

export const fixedExpenses = pgTable(
  "fixed_expenses",
  {
    ...uuidId(),
    ...userOwned(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => budgetCategories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    amountMinorUnits: bigint("amount_minor_units", {
      mode: "number",
    }).notNull(),
    dueDay: smallint("due_day"),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps(),
  },
  (table) => [
    index("idx_fixed_expenses_user_category").on(
      table.userId,
      table.categoryId,
    ),
    check(
      "chk_fixed_expenses_amount_positive",
      sql`${table.amountMinorUnits} > 0`,
    ),
    check(
      "chk_fixed_expenses_due_day_range",
      sql`${table.dueDay} IS NULL OR ${table.dueDay} BETWEEN 1 AND 31`,
    ),
  ],
);
