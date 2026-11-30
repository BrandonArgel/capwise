import { and, eq } from "drizzle-orm";
import {
  debtIdSchema,
  type RecordDebtPaymentInput,
  recordDebtPaymentSchema,
} from "@/features/debts/schemas/debt-schema";
import { db } from "@/shared/db";
import { debts } from "@/shared/db/schema/debts";

export async function recordDebtPayment(
  userId: string,
  debtId: string,
  rawInput: RecordDebtPaymentInput,
): Promise<
  | {
      ok: true;
      id: string;
      name: string;
      previousBalanceMinorUnits: number;
      newBalanceMinorUnits: number;
    }
  | { ok: false; reason: "NOT_FOUND" | "ALREADY_PAID_OFF" }
> {
  const { debtId: validatedId } = debtIdSchema.parse({ debtId });
  const { amountMinorUnits } = recordDebtPaymentSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: debts.id,
        name: debts.name,
        balanceMinorUnits: debts.balanceMinorUnits,
      })
      .from(debts)
      .where(and(eq(debts.id, validatedId), eq(debts.userId, userId)))
      .limit(1);

    if (!existing) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const currentBalance = BigInt(existing.balanceMinorUnits);
    if (currentBalance <= BigInt(0)) {
      return { ok: false, reason: "ALREADY_PAID_OFF" };
    }

    const payment = BigInt(amountMinorUnits);
    const nextBalance =
      currentBalance > payment ? currentBalance - payment : BigInt(0);

    const [updated] = await tx
      .update(debts)
      .set({ balanceMinorUnits: Number(nextBalance) })
      .where(and(eq(debts.id, validatedId), eq(debts.userId, userId)))
      .returning({
        id: debts.id,
        name: debts.name,
        balanceMinorUnits: debts.balanceMinorUnits,
      });

    if (!updated) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return {
      ok: true,
      id: updated.id,
      name: updated.name,
      previousBalanceMinorUnits: Number(currentBalance),
      newBalanceMinorUnits: updated.balanceMinorUnits,
    };
  });
}
