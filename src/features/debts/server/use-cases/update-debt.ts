import { and, eq } from "drizzle-orm";
import {
  debtIdSchema,
  type UpdateDebtInput,
  updateDebtSchema,
} from "@/features/debts/schemas/debt-schema";
import { db } from "@/shared/db";
import { debts } from "@/shared/db/schema/debts";

export async function updateDebt(
  userId: string,
  debtId: string,
  rawInput: UpdateDebtInput,
): Promise<
  { ok: true; id: string; name: string } | { ok: false; reason: "NOT_FOUND" }
> {
  const { debtId: validatedId } = debtIdSchema.parse({ debtId });
  const input = updateDebtSchema.parse(rawInput);

  const [updated] = await db
    .update(debts)
    .set({
      name: input.name,
      lender: input.lender ?? null,
      currencyCode: input.currencyCode,
      balanceMinorUnits: input.balanceMinorUnits,
      minimumPaymentMinorUnits: input.minimumPaymentMinorUnits,
      interestRateBps: input.interestRateBps,
      dueDay: input.dueDay ?? null,
    })
    .where(and(eq(debts.id, validatedId), eq(debts.userId, userId)))
    .returning({ id: debts.id, name: debts.name });

  if (!updated) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  return { ok: true, id: updated.id, name: updated.name };
}
