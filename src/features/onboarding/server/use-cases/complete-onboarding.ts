import { and, eq, gte, isNull, lte } from "drizzle-orm";
import {
  type BudgetCategoryRole,
  type BudgetPresetId,
  calculatePresetAllocations,
  getBudgetPresetById,
} from "@/features/onboarding/constants/budget-presets";
import type { OnboardingInput } from "@/features/onboarding/schemas/onboarding-schema";
import { db } from "@/shared/db";
import { users } from "@/shared/db/schema/auth";
import {
  budgetCategories,
  budgetPeriodAllocations,
  budgetPeriods,
  budgetTemplateItems,
  budgetTemplates,
} from "@/shared/db/schema/budgets";

function getCurrentUtcMonthDateRange(now = new Date()): {
  startDate: string;
  endDate: string;
} {
  const year = now.getUTCFullYear();
  const monthIndex = now.getUTCMonth();
  const monthNumber = String(monthIndex + 1).padStart(2, "0");
  const lastDayOfMonth = new Date(
    Date.UTC(year, monthIndex + 1, 0),
  ).getUTCDate();

  return {
    startDate: `${year}-${monthNumber}-01`,
    endDate: `${year}-${monthNumber}-${String(lastDayOfMonth).padStart(2, "0")}`,
  };
}

interface CompleteOnboardingResult {
  userId: string;
  baseCurrency: OnboardingInput["currencyCode"];
  locale: string | null;
  presetId: BudgetPresetId;
  templateId: string;
  budgetPeriodId: string | null;
  startDate: string;
  endDate: string;
  incomeSnapshot: number;
  categoryCount: number;
}

export async function completeOnboarding({
  userId,
  input,
}: {
  userId: string;
  input: OnboardingInput;
}): Promise<CompleteOnboardingResult> {
  const preset = getBudgetPresetById(input.presetId);
  const allocations = calculatePresetAllocations(
    input.monthlyIncomeMinor,
    preset.items,
  );
  const allocationById = new Map(
    allocations.map((allocation) => [
      allocation.id,
      allocation.allocatedMinorUnits,
    ]),
  );

  return db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        baseCurrency: input.currencyCode,
        ...(input.locale ? { locale: input.locale } : {}),
      })
      .where(eq(users.id, userId));

    const [existingTemplate] = await tx
      .select({ id: budgetTemplates.id })
      .from(budgetTemplates)
      .where(
        and(
          eq(budgetTemplates.userId, userId),
          eq(budgetTemplates.isActive, true),
        ),
      )
      .limit(1);

    let templateId: string;
    if (existingTemplate) {
      await tx
        .update(budgetTemplates)
        .set({
          name: input.defaultTemplateName,
          currencyCode: input.currencyCode,
          defaultIncome: input.monthlyIncomeMinor,
          defaultCycleType: input.cycleType,
        })
        .where(eq(budgetTemplates.id, existingTemplate.id));
      templateId = existingTemplate.id;
    } else {
      const [createdTemplate] = await tx
        .insert(budgetTemplates)
        .values({
          userId,
          name: input.defaultTemplateName,
          defaultCycleType: input.cycleType,
          currencyCode: input.currencyCode,
          defaultIncome: input.monthlyIncomeMinor,
          isActive: true,
        })
        .returning({ id: budgetTemplates.id });

      if (!createdTemplate) {
        throw new Error("Failed to create initial budget template.");
      }
      templateId = createdTemplate.id;
    }

    const existingCategories = await tx
      .select({
        id: budgetCategories.id,
        name: budgetCategories.name,
        role: budgetCategories.role,
      })
      .from(budgetCategories)
      .where(
        and(
          eq(budgetCategories.userId, userId),
          isNull(budgetCategories.archivedAt),
        ),
      );

    const categoryByKey = new Map(
      existingCategories.map((category) => [
        `${category.name}::${category.role}`,
        category,
      ]),
    );

    const resolvedItems: Array<{
      categoryId: string;
      name: string;
      role: BudgetCategoryRole;
      percentageBps: number;
      allocatedAmount: number;
      sortOrder: number;
    }> = [];

    for (let index = 0; index < preset.items.length; index += 1) {
      const item = preset.items[index];
      const categoryName =
        input.categoryNames?.[item.id]?.trim() || item.defaultName;
      const lookupKey = `${categoryName}::${item.role}`;
      let category = categoryByKey.get(lookupKey);

      if (!category) {
        const [createdCategory] = await tx
          .insert(budgetCategories)
          .values({
            userId,
            name: categoryName,
            role: item.role,
          })
          .returning({
            id: budgetCategories.id,
            name: budgetCategories.name,
            role: budgetCategories.role,
          });

        if (!createdCategory) {
          throw new Error("Failed to create budget category.");
        }
        category = createdCategory;
        categoryByKey.set(lookupKey, category);
      }

      resolvedItems.push({
        categoryId: category.id,
        name: category.name,
        role: category.role,
        percentageBps: item.percentageBps,
        allocatedAmount: allocationById.get(item.id) ?? 0,
        sortOrder: index,
      });
    }

    await tx
      .delete(budgetTemplateItems)
      .where(eq(budgetTemplateItems.templateId, templateId));

    await tx.insert(budgetTemplateItems).values(
      resolvedItems.map((item) => ({
        templateId,
        categoryId: item.categoryId,
        percentageBps: item.percentageBps,
        sortOrder: item.sortOrder,
      })),
    );

    const { startDate, endDate } = getCurrentUtcMonthDateRange();

    const [activePeriod] = await tx
      .select({
        id: budgetPeriods.id,
        startDate: budgetPeriods.startDate,
        endDate: budgetPeriods.endDate,
      })
      .from(budgetPeriods)
      .where(
        and(
          eq(budgetPeriods.userId, userId),
          eq(budgetPeriods.status, "active"),
        ),
      )
      .limit(1);

    let budgetPeriodId: string | null = null;
    let resolvedStartDate = startDate;
    let resolvedEndDate = endDate;

    if (activePeriod) {
      await tx
        .update(budgetPeriods)
        .set({
          currencyCode: input.currencyCode,
          incomeSnapshot: input.monthlyIncomeMinor,
          cycleType: input.cycleType,
        })
        .where(eq(budgetPeriods.id, activePeriod.id));

      budgetPeriodId = activePeriod.id;
      resolvedStartDate = activePeriod.startDate;
      resolvedEndDate = activePeriod.endDate;
    } else {
      const [overlappingPeriod] = await tx
        .select({ id: budgetPeriods.id })
        .from(budgetPeriods)
        .where(
          and(
            eq(budgetPeriods.userId, userId),
            lte(budgetPeriods.startDate, endDate),
            gte(budgetPeriods.endDate, startDate),
          ),
        )
        .limit(1);

      if (!overlappingPeriod) {
        const [createdPeriod] = await tx
          .insert(budgetPeriods)
          .values({
            userId,
            cycleType: input.cycleType,
            startDate,
            endDate,
            currencyCode: input.currencyCode,
            incomeSnapshot: input.monthlyIncomeMinor,
            status: "active",
          })
          .returning({ id: budgetPeriods.id });

        if (!createdPeriod) {
          throw new Error("Failed to create initial budget period.");
        }
        budgetPeriodId = createdPeriod.id;
      }
    }

    if (budgetPeriodId) {
      await tx
        .delete(budgetPeriodAllocations)
        .where(eq(budgetPeriodAllocations.budgetPeriodId, budgetPeriodId));

      await tx.insert(budgetPeriodAllocations).values(
        resolvedItems.map((item) => ({
          budgetPeriodId,
          categoryId: item.categoryId,
          categoryNameSnapshot: item.name,
          categoryRoleSnapshot: item.role,
          percentageBps: item.percentageBps,
          allocatedAmount: item.allocatedAmount,
        })),
      );
    }

    return {
      userId,
      baseCurrency: input.currencyCode,
      locale: input.locale ?? null,
      presetId: preset.id,
      templateId,
      budgetPeriodId,
      startDate: resolvedStartDate,
      endDate: resolvedEndDate,
      incomeSnapshot: input.monthlyIncomeMinor,
      categoryCount: resolvedItems.length,
    };
  });
}
