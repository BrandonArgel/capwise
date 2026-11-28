import { and, eq, isNull } from "drizzle-orm";
import {
  type SinkingFundDomainErrorCode,
  type UpdateSinkingFundInput,
  updateSinkingFundSchema,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { db } from "@/shared/db";
import { sinkingFunds } from "@/shared/db/schema/accounts";
import { budgetCategories } from "@/shared/db/schema/budgets";

type UpdateSinkingFundResult =
  | { ok: true; id: string; name: string }
  | { ok: false; reason: SinkingFundDomainErrorCode };

export async function updateSinkingFund(
  userId: string,
  fundId: string,
  rawInput: UpdateSinkingFundInput,
): Promise<UpdateSinkingFundResult> {
  const input = updateSinkingFundSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [[existing], [category]] = await Promise.all([
      tx
        .select()
        .from(sinkingFunds)
        .where(
          and(eq(sinkingFunds.id, fundId), eq(sinkingFunds.userId, userId)),
        )
        .limit(1),
      input.categoryId
        ? tx
            .select({ id: budgetCategories.id })
            .from(budgetCategories)
            .where(
              and(
                eq(budgetCategories.id, input.categoryId),
                eq(budgetCategories.userId, userId),
                isNull(budgetCategories.archivedAt),
              ),
            )
            .limit(1)
        : Promise.resolve([undefined]),
    ]);

    if (!existing) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    if (existing.archivedAt !== null || existing.status === "archived") {
      return { ok: false, reason: "ARCHIVED" };
    }

    if (input.categoryId && !category) {
      return { ok: false, reason: "CATEGORY_NOT_FOUND" };
    }

    const nextStatus =
      BigInt(existing.currentAmount) >= BigInt(input.targetAmountMinorUnits)
        ? "completed"
        : "active";

    const [updated] = await tx
      .update(sinkingFunds)
      .set({
        name: input.name,
        targetAmount: input.targetAmountMinorUnits,
        targetDate: input.targetDate ?? null,
        categoryId: category?.id ?? null,
        color: input.color === undefined ? existing.color : input.color,
        status: nextStatus,
      })
      .where(
        and(eq(sinkingFunds.id, existing.id), eq(sinkingFunds.userId, userId)),
      )
      .returning({ id: sinkingFunds.id, name: sinkingFunds.name });

    if (!updated) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return { ok: true, id: updated.id, name: updated.name };
  });
}
