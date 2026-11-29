import { z } from "zod";
import {
  MAX_CATEGORY_PERCENTAGE,
  MIN_CATEGORY_PERCENTAGE,
  PERCENTAGE_TOTAL_UNITS,
} from "@/features/budget-periods/lib/budget-percentage-math";
import {
  MAX_BUDGET_CATEGORIES,
  MIN_BUDGET_CATEGORIES,
} from "@/features/budget-periods/utils/wheel-geometry";
import { ACCENT_COLOR_KEYS, type AccentColor } from "@/shared/config/colors";
import type { CurrencyCode } from "@/shared/i18n/currencies";

const BUDGET_CATEGORY_ROLES = [
  "fixed_costs",
  "savings",
  "investments",
  "guilt_free",
  "custom",
] as const;

const budgetTemplateItemInputSchema = z.object({
  categoryId: z.uuid({ error: "invalid_category" }).optional(),
  name: z
    .string()
    .trim()
    .min(1, { error: "name_required" })
    .max(60, { error: "name_too_long" }),
  color: z.enum(ACCENT_COLOR_KEYS).nullable().optional(),
  role: z.enum(BUDGET_CATEGORY_ROLES).default("custom"),
  percentageBps: z
    .number()
    .int({ error: "invalid_percentage" })
    .min(MIN_CATEGORY_PERCENTAGE, { error: "percentage_too_low" })
    .max(MAX_CATEGORY_PERCENTAGE, { error: "percentage_too_high" }),
});

export const updateBudgetTemplateSchema = z
  .object({
    items: z
      .array(budgetTemplateItemInputSchema)
      .min(MIN_BUDGET_CATEGORIES, { error: "too_few_categories" })
      .max(MAX_BUDGET_CATEGORIES, { error: "too_many_categories" }),
  })
  .superRefine((data, ctx) => {
    let totalBps = 0;
    const seenIds = new Set<string>();

    for (const item of data.items) {
      totalBps += item.percentageBps;
      if (item.categoryId) {
        if (seenIds.has(item.categoryId)) {
          ctx.addIssue({
            code: "custom",
            message: "duplicate_category",
            path: ["items"],
          });
          return;
        }
        seenIds.add(item.categoryId);
      }
    }

    if (totalBps !== PERCENTAGE_TOTAL_UNITS) {
      ctx.addIssue({
        code: "custom",
        message: "total_must_equal_100",
        path: ["items"],
      });
    }
  });

export type UpdateBudgetTemplateInput = z.infer<
  typeof updateBudgetTemplateSchema
>;

export type UpdateBudgetTemplateErrorCode =
  | "NO_ACTIVE_TEMPLATE"
  | "CATEGORY_NOT_FOUND"
  | "VALIDATION_ERROR";

export interface BudgetEditorItemDto {
  categoryId: string;
  name: string;
  role: (typeof BUDGET_CATEGORY_ROLES)[number];
  color: AccentColor | null;
  percentageBps: number;
  sortOrder: number;
}

export interface BudgetEditorDataDto {
  templateId: string;
  templateName: string;
  currencyCode: CurrencyCode;
  incomeMinorUnits: number;
  activePeriodId: string | null;
  items: BudgetEditorItemDto[];
}
