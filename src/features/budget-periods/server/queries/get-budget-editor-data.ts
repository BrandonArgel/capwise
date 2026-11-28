import { and, asc, eq } from "drizzle-orm";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import type {
  BudgetEditorDataDto,
  BudgetEditorItemDto,
} from "@/features/budget-periods/schemas/budget-template-schema";
import { isAccentColor } from "@/shared/config/colors";
import { db } from "@/shared/db";
import {
  budgetCategories,
  budgetPeriods,
  budgetTemplateItems,
  budgetTemplates,
} from "@/shared/db/schema/budgets";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

export async function getBudgetEditorData(
  userId: string,
): Promise<BudgetEditorDataDto | null> {
  const [[activeTemplate], [activePeriod]] = await Promise.all([
    db
      .select()
      .from(budgetTemplates)
      .where(
        and(
          eq(budgetTemplates.userId, userId),
          eq(budgetTemplates.isActive, true),
        ),
      )
      .limit(1),
    db
      .select()
      .from(budgetPeriods)
      .where(
        and(
          eq(budgetPeriods.userId, userId),
          eq(budgetPeriods.status, "active"),
        ),
      )
      .limit(1),
  ]);

  if (!activeTemplate) {
    return null;
  }

  const rows = await db
    .select({
      categoryId: budgetCategories.id,
      name: budgetCategories.name,
      role: budgetCategories.role,
      color: budgetCategories.color,
      percentageBps: budgetTemplateItems.percentageBps,
      sortOrder: budgetTemplateItems.sortOrder,
    })
    .from(budgetTemplateItems)
    .innerJoin(
      budgetCategories,
      eq(budgetTemplateItems.categoryId, budgetCategories.id),
    )
    .where(eq(budgetTemplateItems.templateId, activeTemplate.id))
    .orderBy(asc(budgetTemplateItems.sortOrder), asc(budgetCategories.name));

  const items: BudgetEditorItemDto[] = rows.map((row) => ({
    categoryId: row.categoryId,
    name: row.name,
    role: row.role,
    color: isAccentColor(row.color) ? row.color : null,
    percentageBps: row.percentageBps,
    sortOrder: row.sortOrder,
  }));

  const rawCurrency = activePeriod?.currencyCode ?? activeTemplate.currencyCode;
  const currencyCode = isSupportedAccountCurrencyCode(rawCurrency)
    ? rawCurrency
    : DEFAULT_CURRENCY_CODE;

  return {
    templateId: activeTemplate.id,
    templateName: activeTemplate.name,
    currencyCode,
    incomeMinorUnits:
      activePeriod?.incomeSnapshot ?? activeTemplate.defaultIncome,
    activePeriodId: activePeriod?.id ?? null,
    items,
  };
}
