import { and, eq, or } from "drizzle-orm";
import { archiveAccountSchema } from "@/features/accounts/schemas/account-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { installmentPlans } from "@/shared/db/schema/installments";
import { transactions } from "@/shared/db/schema/transactions";

type DeleteAccountResult =
  | { ok: true; account: { id: string; name: string } }
  | { ok: false; reason: "NOT_FOUND" | "ACCOUNT_HAS_HISTORY" };

function isForeignKeyViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const pgCode = (error as { code?: unknown }).code;
  return pgCode === "23503";
}

export async function deleteAccount(
  userId: string,
  accountId: string,
): Promise<DeleteAccountResult> {
  const parsed = archiveAccountSchema.parse({ accountId });

  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: accounts.id, name: accounts.name })
        .from(accounts)
        .where(
          and(eq(accounts.id, parsed.accountId), eq(accounts.userId, userId)),
        )
        .limit(1);

      if (!existing) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const [[txRef], [planRef]] = await Promise.all([
        tx
          .select({ id: transactions.id })
          .from(transactions)
          .where(
            and(
              eq(transactions.userId, userId),
              or(
                eq(transactions.accountId, existing.id),
                eq(transactions.destinationAccountId, existing.id),
              ),
            ),
          )
          .limit(1),
        tx
          .select({ id: installmentPlans.id })
          .from(installmentPlans)
          .where(
            and(
              eq(installmentPlans.userId, userId),
              eq(installmentPlans.accountId, existing.id),
            ),
          )
          .limit(1),
      ]);

      if (txRef || planRef) {
        return { ok: false, reason: "ACCOUNT_HAS_HISTORY" };
      }

      const [deleted] = await tx
        .delete(accounts)
        .where(and(eq(accounts.id, existing.id), eq(accounts.userId, userId)))
        .returning({ id: accounts.id, name: accounts.name });

      if (!deleted) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      return { ok: true, account: deleted };
    });
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      return { ok: false, reason: "ACCOUNT_HAS_HISTORY" };
    }
    throw error;
  }
}
