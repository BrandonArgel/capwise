import { and, eq, inArray } from "drizzle-orm";
import { calculatePresetAllocations } from "@/features/budget-periods/constants/budget-presets";
import {
  type BudgetEditorItemDto,
  type UpdateBudgetTemplateErrorCode,
  type UpdateBudgetTemplateInput,
  updateBudgetTemplateSchema,
} from "@/features/budget-periods/schemas/budget-template-schema";
import { isAccentColor } from "@/shared/config/colors";
import { db } from "@/shared/db";
import {
  budgetCategories,
  budgetPeriodAllocations,
  budgetPeriods,
  budgetTemplateItems,
  budgetTemplates,
} from "@/shared/db/schema/budgets";

type UpdateBudgetTemplateResult =
  | {
      ok: true;
      templateId: string;
      items: BudgetEditorItemDto[];
    }
  | { ok: false; reason: UpdateBudgetTemplateErrorCode };

export async function updateBudgetTemplate(
  userId: string,
  rawInput: UpdateBudgetTemplateInput,
): Promise<UpdateBudgetTemplateResult> {
  const input = updateBudgetTemplateSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [[activeTemplate], [activePeriod]] = await Promise.all([
      tx
        .select()
        .from(budgetTemplates)
        .where(
          and(
            eq(budgetTemplates.userId, userId),
            eq(budgetTemplates.isActive, true),
          ),
        )
        .limit(1),
      tx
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
      return { ok: false, reason: "NO_ACTIVE_TEMPLATE" };
    }

    const suppliedCategoryIds = input.items
      .map((item) => item.categoryId)
      .filter((id): id is string => Boolean(id));

    if (suppliedCategoryIds.length > 0) {
      const ownedCategories = await tx
        .select({ id: budgetCategories.id })
        .from(budgetCategories)
        .where(
          and(
            eq(budgetCategories.userId, userId),
            inArray(budgetCategories.id, suppliedCategoryIds),
          ),
        );

      if (ownedCategories.length !== suppliedCategoryIds.length) {
        return { ok: false, reason: "CATEGORY_NOT_FOUND" };
      }
    }

    const resolvedItems: BudgetEditorItemDto[] = [];

    for (let index = 0; index < input.items.length; index += 1) {
      const item = input.items[index];
      if (!item) {
        continue;
      }

      if (item.categoryId) {
        const [updatedCategory] = await tx
          .update(budgetCategories)
          .set({
            name: item.name,
            role: item.role,
            color: item.color ?? null,
            archivedAt: null,
          })
          .where(
            and(
              eq(budgetCategories.id, item.categoryId),
              eq(budgetCategories.userId, userId),
            ),
          )
          .returning();

        if (!updatedCategory) {
          return { ok: false, reason: "CATEGORY_NOT_FOUND" };
        }

        resolvedItems.push({
          categoryId: updatedCategory.id,
          name: updatedCategory.name,
          role: updatedCategory.role,
          color: isAccentColor(updatedCategory.color)
            ? updatedCategory.color
            : null,
          percentageBps: item.percentageBps,
          sortOrder: index,
        });
      } else {
        const [createdCategory] = await tx
          .insert(budgetCategories)
          .values({
            userId,
            name: item.name,
            role: item.role,
            color: item.color ?? null,
          })
          .returning();

        if (!createdCategory) {
          throw new Error("Failed to insert budget category.");
        }

        resolvedItems.push({
          categoryId: createdCategory.id,
          name: createdCategory.name,
          role: createdCategory.role,
          color: isAccentColor(createdCategory.color)
            ? createdCategory.color
            : null,
          percentageBps: item.percentageBps,
          sortOrder: index,
        });
      }
    }

    await tx
      .delete(budgetTemplateItems)
      .where(eq(budgetTemplateItems.templateId, activeTemplate.id));

    await tx.insert(budgetTemplateItems).values(
      resolvedItems.map((item) => ({
        templateId: activeTemplate.id,
        categoryId: item.categoryId,
        percentageBps: item.percentageBps,
        sortOrder: item.sortOrder,
      })),
    );

    if (activePeriod) {
      const allocations = calculatePresetAllocations(
        activePeriod.incomeSnapshot,
        resolvedItems.map((item) => ({
          id: item.categoryId,
          percentageBps: item.percentageBps,
        })),
      );

      const amountByCategoryId = new Map(
        allocations.map((allocation) => [
          allocation.id,
          allocation.allocatedMinorUnits,
        ]),
      );

      await tx
        .delete(budgetPeriodAllocations)
        .where(eq(budgetPeriodAllocations.budgetPeriodId, activePeriod.id));

      await tx.insert(budgetPeriodAllocations).values(
        resolvedItems.map((item) => ({
          budgetPeriodId: activePeriod.id,
          categoryId: item.categoryId,
          categoryNameSnapshot: item.name,
          categoryRoleSnapshot: item.role,
          percentageBps: item.percentageBps,
          allocatedAmount: amountByCategoryId.get(item.categoryId) ?? 0,
        })),
      );
    }

    return {
      ok: true,
      templateId: activeTemplate.id,
      items: resolvedItems,
    };
  });
}
