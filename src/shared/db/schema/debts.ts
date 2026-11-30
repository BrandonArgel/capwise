import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { currencyCodeColumn, timestamps, uuidId } from "./helpers";

export const debts = pgTable(
  "debts",
  {
    ...uuidId(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    lender: text("lender"),
    currencyCode: currencyCodeColumn(),
    balanceMinorUnits: bigint("balance_minor_units", {
      mode: "number",
    }).notNull(),
    minimumPaymentMinorUnits: bigint("minimum_payment_minor_units", {
      mode: "number",
    }).notNull(),
    interestRateBps: integer("interest_rate_bps").notNull().default(0),
    dueDay: integer("due_day"),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps(),
  },
  (table) => [
    index("idx_debts_user_active").on(table.userId, table.isActive),
    check(
      "chk_debts_balance_non_negative",
      sql`${table.balanceMinorUnits} >= 0`,
    ),
    check(
      "chk_debts_minimum_payment_positive",
      sql`${table.minimumPaymentMinorUnits} > 0`,
    ),
    check(
      "chk_debts_interest_rate_bps_range",
      sql`${table.interestRateBps} >= 0 AND ${table.interestRateBps} <= 100000`,
    ),
    check(
      "chk_debts_due_day_range",
      sql`${table.dueDay} IS NULL OR (${table.dueDay} >= 1 AND ${table.dueDay} <= 31)`,
    ),
  ],
);
