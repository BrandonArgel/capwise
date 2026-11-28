import { and, eq, isNotNull } from "drizzle-orm";
import { sinkingFundIdSchema } from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { db } from "@/shared/db";
import { sinkingFunds } from "@/shared/db/schema/accounts";

type UnarchiveSinkingFundResult =
  | { ok: true; id: string; name: string }
  | { ok: false; reason: "NOT_FOUND" };

export async function unarchiveSinkingFund(
  userId: string,
  fundId: string,
): Promise<UnarchiveSinkingFundResult> {
  const parsed = sinkingFundIdSchema.parse({ fundId });

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: sinkingFunds.id,
        currentAmount: sinkingFunds.currentAmount,
        targetAmount: sinkingFunds.targetAmount,
      })
      .from(sinkingFunds)
      .where(
        and(
          eq(sinkingFunds.id, parsed.fundId),
          eq(sinkingFunds.userId, userId),
          isNotNull(sinkingFunds.archivedAt),
        ),
      )
      .limit(1);

    if (!existing) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const nextStatus =
      BigInt(existing.currentAmount) >= BigInt(existing.targetAmount)
        ? "completed"
        : "active";

    const [restored] = await tx
      .update(sinkingFunds)
      .set({ archivedAt: null, status: nextStatus })
      .where(
        and(
          eq(sinkingFunds.id, existing.id),
          eq(sinkingFunds.userId, userId),
          isNotNull(sinkingFunds.archivedAt),
        ),
      )
      .returning({ id: sinkingFunds.id, name: sinkingFunds.name });

    if (!restored) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return { ok: true, id: restored.id, name: restored.name };
  });
}
