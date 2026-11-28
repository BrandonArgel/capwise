import { and, eq, isNull } from "drizzle-orm";
import {
  type FixedExpenseDto,
  type UpdateFixedExpenseInput,
  updateFixedExpenseSchema,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import { db } from "@/shared/db";
import { budgetCategories } from "@/shared/db/schema/budgets";
import { fixedExpenses } from "@/shared/db/schema/fixed-expenses";

type UpdateFixedExpenseResult =
  | { ok: true; fixedExpense: FixedExpenseDto }
  | { ok: false; reason: "NOT_FOUND" | "CATEGORY_NOT_FOUND" };

export async function updateFixedExpense(
  userId: string,
  fixedExpenseId: string,
  rawInput: UpdateFixedExpenseInput,
): Promise<UpdateFixedExpenseResult> {
  const input = updateFixedExpenseSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(fixedExpenses)
      .where(
        and(
          eq(fixedExpenses.id, fixedExpenseId),
          eq(fixedExpenses.userId, userId),
        ),
      )
      .limit(1);

    if (!existing) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const nextCategoryId = input.categoryId ?? existing.categoryId;
    if (input.categoryId) {
      const [category] = await tx
        .select({ id: budgetCategories.id })
        .from(budgetCategories)
        .where(
          and(
            eq(budgetCategories.id, input.categoryId),
            eq(budgetCategories.userId, userId),
            isNull(budgetCategories.archivedAt),
          ),
        )
        .limit(1);

      if (!category) {
        return { ok: false, reason: "CATEGORY_NOT_FOUND" };
      }
    }

    const [updated] = await tx
      .update(fixedExpenses)
      .set({
        name: input.name,
        categoryId: nextCategoryId,
        amountMinorUnits: input.amountMinorUnits,
        dueDay: input.dueDay === undefined ? existing.dueDay : input.dueDay,
      })
      .where(
        and(
          eq(fixedExpenses.id, fixedExpenseId),
          eq(fixedExpenses.userId, userId),
        ),
      )
      .returning();

    if (!updated) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return {
      ok: true,
      fixedExpense: {
        id: updated.id,
        categoryId: updated.categoryId,
        name: updated.name,
        amountMinorUnits: updated.amountMinorUnits,
        dueDay: updated.dueDay,
        isActive: updated.isActive,
        isPaidInCurrentPeriod: false,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    };
  });
}
