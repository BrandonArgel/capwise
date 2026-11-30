import {
  type CreateDebtInput,
  createDebtSchema,
} from "@/features/debts/schemas/debt-schema";
import { db } from "@/shared/db";
import { debts } from "@/shared/db/schema/debts";

export async function createDebt(
  userId: string,
  rawInput: CreateDebtInput,
): Promise<{ ok: true; id: string; name: string }> {
  const input = createDebtSchema.parse(rawInput);

  const [created] = await db
    .insert(debts)
    .values({
      userId,
      name: input.name,
      lender: input.lender ?? null,
      currencyCode: input.currencyCode,
      balanceMinorUnits: input.balanceMinorUnits,
      minimumPaymentMinorUnits: input.minimumPaymentMinorUnits,
      interestRateBps: input.interestRateBps,
      dueDay: input.dueDay ?? null,
      isActive: true,
    })
    .returning({ id: debts.id, name: debts.name });

  if (!created) {
    throw new Error("Failed to create debt.");
  }

  return { ok: true, id: created.id, name: created.name };
}
