import { and, eq, isNull } from "drizzle-orm";
import {
  type CreateFixedExpenseInput,
  createFixedExpenseSchema,
  type FixedExpenseDto,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import { db } from "@/shared/db";
import { budgetCategories } from "@/shared/db/schema/budgets";
import { fixedExpenses } from "@/shared/db/schema/fixed-expenses";

type CreateFixedExpenseResult =
  | { ok: true; fixedExpense: FixedExpenseDto }
  | { ok: false; reason: "CATEGORY_NOT_FOUND" };

export async function createFixedExpense(
  userId: string,
  rawInput: CreateFixedExpenseInput,
): Promise<CreateFixedExpenseResult> {
  const input = createFixedExpenseSchema.parse(rawInput);

  return db.transaction(async (tx) => {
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

    const [created] = await tx
      .insert(fixedExpenses)
      .values({
        userId,
        categoryId: input.categoryId,
        name: input.name,
        amountMinorUnits: input.amountMinorUnits,
        dueDay: input.dueDay ?? null,
        isActive: true,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to insert fixed expense.");
    }

    return {
      ok: true,
      fixedExpense: {
        id: created.id,
        categoryId: created.categoryId,
        name: created.name,
        amountMinorUnits: created.amountMinorUnits,
        dueDay: created.dueDay,
        isActive: created.isActive,
        isPaidInCurrentPeriod: false,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    };
  });
}
