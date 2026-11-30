import { and, eq } from "drizzle-orm";
import { debtIdSchema } from "@/features/debts/schemas/debt-schema";
import { db } from "@/shared/db";
import { debts } from "@/shared/db/schema/debts";

export async function deleteDebt(
  userId: string,
  debtId: string,
): Promise<
  { ok: true; id: string; name: string } | { ok: false; reason: "NOT_FOUND" }
> {
  const { debtId: validatedId } = debtIdSchema.parse({ debtId });

  const [deleted] = await db
    .delete(debts)
    .where(and(eq(debts.id, validatedId), eq(debts.userId, userId)))
    .returning({ id: debts.id, name: debts.name });

  if (!deleted) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  return { ok: true, id: deleted.id, name: deleted.name };
}
