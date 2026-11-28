import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  index,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { accounts } from "./accounts";
import { userOwned } from "./auth";
import { budgetCategories } from "./budgets";
import { installmentPlanStatusEnum } from "./enums";
import { currencyCodeColumn, timestamps, uuidId } from "./helpers";

export const installmentPlans = pgTable(
  "installment_plans",
  {
    ...uuidId(),
    ...userOwned(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    categoryId: uuid("category_id").references(() => budgetCategories.id, {
      onDelete: "restrict",
    }),
    description: text("description").notNull(),
    currencyCode: currencyCodeColumn(),
    totalAmount: bigint("total_amount", { mode: "number" }).notNull(),
    totalInstallments: smallint("total_installments").notNull(),
    paidInstallments: smallint("paid_installments").notNull().default(0),
    purchaseDate: date("purchase_date", { mode: "string" })
      .notNull()
      .default(sql`CURRENT_DATE`),
    status: installmentPlanStatusEnum("status").notNull().default("active"),
    settledAt: timestamp("settled_at", { withTimezone: true, mode: "date" }),
    ...timestamps(),
  },
  (table) => [
    index("idx_installment_plans_user_status").on(table.userId, table.status),
    index("idx_installment_plans_account_status").on(
      table.accountId,
      table.status,
    ),
    check("chk_ip_total_amount_positive", sql`${table.totalAmount} > 0`),
    check("chk_ip_min_installments", sql`${table.totalInstallments} >= 2`),
    check("chk_ip_max_installments", sql`${table.totalInstallments} <= 60`),
    check(
      "chk_ip_paid_installments_range",
      sql`${table.paidInstallments} >= 0 AND ${table.paidInstallments} <= ${table.totalInstallments}`,
    ),
  ],
);
