import { and, eq, isNull } from "drizzle-orm";
import {
  creditCardAccountIdSchema,
  type UpdateCreditCardDebtTermsInput,
  updateCreditCardDebtTermsSchema,
} from "@/features/debts/schemas/debt-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";

export async function updateCreditCardDebtTerms(
  userId: string,
  accountId: string,
  rawInput: UpdateCreditCardDebtTermsInput,
): Promise<
  { ok: true; id: string; name: string } | { ok: false; reason: "NOT_FOUND" }
> {
  const { accountId: validatedId } = creditCardAccountIdSchema.parse({
    accountId,
  });
  const input = updateCreditCardDebtTermsSchema.parse(rawInput);

  const [updated] = await db
    .update(accounts)
    .set({
      interestRateBps: input.interestRateBps,
      minimumPaymentMinorUnits: input.minimumPaymentMinorUnits,
    })
    .where(
      and(
        eq(accounts.id, validatedId),
        eq(accounts.userId, userId),
        eq(accounts.type, "credit_card"),
        isNull(accounts.archivedAt),
      ),
    )
    .returning({ id: accounts.id, name: accounts.name });

  if (!updated) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  return { ok: true, id: updated.id, name: updated.name };
}
