import { and, eq } from "drizzle-orm";
import { deleteFixedExpenseSchema } from "@/features/budget-periods/schemas/fixed-expense-schema";
import { db } from "@/shared/db";
import { fixedExpenses } from "@/shared/db/schema/fixed-expenses";

type DeleteFixedExpenseResult =
  | { ok: true; id: string }
  | { ok: false; reason: "NOT_FOUND" };

export async function deleteFixedExpense(
  userId: string,
  fixedExpenseId: string,
): Promise<DeleteFixedExpenseResult> {
  const parsed = deleteFixedExpenseSchema.parse({ fixedExpenseId });

  return db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(fixedExpenses)
      .where(
        and(
          eq(fixedExpenses.id, parsed.fixedExpenseId),
          eq(fixedExpenses.userId, userId),
        ),
      )
      .returning({ id: fixedExpenses.id });

    if (!deleted) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return { ok: true, id: deleted.id };
  });
}
