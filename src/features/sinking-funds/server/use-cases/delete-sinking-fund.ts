import { and, eq } from "drizzle-orm";
import { sinkingFundIdSchema } from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { db } from "@/shared/db";
import { sinkingFunds } from "@/shared/db/schema/accounts";
import { sinkingFundEntries } from "@/shared/db/schema/sinking-fund-entries";
import { transactions } from "@/shared/db/schema/transactions";

type DeleteSinkingFundResult =
  | { ok: true; id: string; name: string }
  | { ok: false; reason: "NOT_FOUND" | "FUND_HAS_HISTORY" };

function isForeignKeyViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  return (error as { code?: unknown }).code === "23503";
}

export async function deleteSinkingFund(
  userId: string,
  fundId: string,
): Promise<DeleteSinkingFundResult> {
  const parsed = sinkingFundIdSchema.parse({ fundId });

  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: sinkingFunds.id, name: sinkingFunds.name })
        .from(sinkingFunds)
        .where(
          and(
            eq(sinkingFunds.id, parsed.fundId),
            eq(sinkingFunds.userId, userId),
          ),
        )
        .limit(1);

      if (!existing) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const [[entryRef], [txRef]] = await Promise.all([
        tx
          .select({ id: sinkingFundEntries.id })
          .from(sinkingFundEntries)
          .where(
            and(
              eq(sinkingFundEntries.userId, userId),
              eq(sinkingFundEntries.sinkingFundId, existing.id),
            ),
          )
          .limit(1),
        tx
          .select({ id: transactions.id })
          .from(transactions)
          .where(
            and(
              eq(transactions.userId, userId),
              eq(transactions.sinkingFundId, existing.id),
            ),
          )
          .limit(1),
      ]);

      if (entryRef || txRef) {
        return { ok: false, reason: "FUND_HAS_HISTORY" };
      }

      const [deleted] = await tx
        .delete(sinkingFunds)
        .where(
          and(
            eq(sinkingFunds.id, existing.id),
            eq(sinkingFunds.userId, userId),
          ),
        )
        .returning({ id: sinkingFunds.id, name: sinkingFunds.name });

      if (!deleted) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      return { ok: true, id: deleted.id, name: deleted.name };
    });
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      return { ok: false, reason: "FUND_HAS_HISTORY" };
    }
    throw error;
  }
}
