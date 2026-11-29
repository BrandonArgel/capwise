import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { userOwned } from "./auth";
import {
  budgetCategoryRoleEnum,
  budgetPeriodStatusEnum,
  cycleTypeEnum,
} from "./enums";
import {
  createdAtColumn,
  currencyCodeColumn,
  timestamps,
  uuidId,
} from "./helpers";

export const budgetCategories = pgTable(
  "budget_categories",
  {
    ...uuidId(),
    ...userOwned(),
    name: text("name").notNull(),
    role: budgetCategoryRoleEnum("role").notNull().default("custom"),
    color: text("color"),
    archivedAt: timestamp("archived_at", { withTimezone: true, mode: "date" }),
    ...createdAtColumn(),
  },
  (table) => [index("idx_budget_categories_user_id").on(table.userId)],
);

export const budgetTemplates = pgTable(
  "budget_templates",
  {
    ...uuidId(),
    ...userOwned(),
    name: text("name").notNull(),
    defaultCycleType: cycleTypeEnum("default_cycle_type").notNull(),
    currencyCode: currencyCodeColumn(),
    defaultIncome: bigint("default_income", { mode: "number" }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uq_budget_templates_one_active_per_user")
      .on(table.userId)
      .where(sql`${table.isActive} = true`),
    check(
      "chk_bt_default_income_non_negative",
      sql`${table.defaultIncome} >= 0`,
    ),
  ],
);

export const budgetTemplateItems = pgTable(
  "budget_template_items",
  {
    ...uuidId(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => budgetTemplates.id, { onDelete: "restrict" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => budgetCategories.id, { onDelete: "restrict" }),
    percentageBps: integer("percentage_bps").notNull(),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (table) => [
    uniqueIndex("uq_bti_template_category").on(
      table.templateId,
      table.categoryId,
    ),
    check(
      "chk_bti_percentage_bps_range",
      sql`${table.percentageBps} > 0 AND ${table.percentageBps} <= 100000000`,
    ),
  ],
);

export const budgetPeriods = pgTable(
  "budget_periods",
  {
    ...uuidId(),
    ...userOwned(),
    cycleType: cycleTypeEnum("cycle_type").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    currencyCode: currencyCodeColumn(),
    incomeSnapshot: bigint("income_snapshot", { mode: "number" }).notNull(),
    status: budgetPeriodStatusEnum("status").notNull().default("active"),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uq_budget_periods_one_active_per_user")
      .on(table.userId)
      .where(sql`${table.status} = 'active'`),
    index("idx_budget_periods_user_dates").on(
      table.userId,
      table.startDate,
      table.endDate,
    ),
    check(
      "chk_budget_periods_valid_range",
      sql`${table.startDate} <= ${table.endDate}`,
    ),
    check(
      "chk_budget_periods_income_non_negative",
      sql`${table.incomeSnapshot} >= 0`,
    ),
  ],
);

export const budgetPeriodAllocations = pgTable(
  "budget_period_allocations",
  {
    ...uuidId(),
    budgetPeriodId: uuid("budget_period_id")
      .notNull()
      .references(() => budgetPeriods.id, { onDelete: "restrict" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => budgetCategories.id, { onDelete: "restrict" }),
    categoryNameSnapshot: text("category_name_snapshot").notNull(),
    categoryRoleSnapshot: budgetCategoryRoleEnum(
      "category_role_snapshot",
    ).notNull(),
    percentageBps: integer("percentage_bps").notNull(),
    allocatedAmount: bigint("allocated_amount", { mode: "number" }).notNull(),
  },
  (table) => [
    uniqueIndex("uq_budget_period_allocations_period_category").on(
      table.budgetPeriodId,
      table.categoryId,
    ),
    check(
      "chk_bpa_percentage_bps_range",
      sql`${table.percentageBps} > 0 AND ${table.percentageBps} <= 100000000`,
    ),
    check("chk_bpa_allocated_non_negative", sql`${table.allocatedAmount} >= 0`),
  ],
);
