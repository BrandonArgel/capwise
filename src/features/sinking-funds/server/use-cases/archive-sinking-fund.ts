import { and, eq, isNull } from "drizzle-orm";
import { sinkingFundIdSchema } from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { db } from "@/shared/db";
import { sinkingFunds } from "@/shared/db/schema/accounts";

type ArchiveSinkingFundResult =
  | { ok: true; id: string; name: string }
  | { ok: false; reason: "NOT_FOUND" };

export async function archiveSinkingFund(
  userId: string,
  fundId: string,
): Promise<ArchiveSinkingFundResult> {
  const parsed = sinkingFundIdSchema.parse({ fundId });

  return db.transaction(async (tx) => {
    const [archived] = await tx
      .update(sinkingFunds)
      .set({ archivedAt: new Date(), status: "archived" })
      .where(
        and(
          eq(sinkingFunds.id, parsed.fundId),
          eq(sinkingFunds.userId, userId),
          isNull(sinkingFunds.archivedAt),
        ),
      )
      .returning({ id: sinkingFunds.id, name: sinkingFunds.name });

    if (!archived) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return { ok: true, id: archived.id, name: archived.name };
  });
}
