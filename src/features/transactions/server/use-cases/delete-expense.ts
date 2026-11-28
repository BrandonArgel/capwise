import { and, eq } from "drizzle-orm";
import {
  deleteExpenseSchema,
  type ExpenseDomainErrorCode,
} from "@/features/transactions/schemas/expense-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { transactions } from "@/shared/db/schema/transactions";

type DeleteExpenseResult =
  | { ok: true; id: string }
  | {
      ok: false;
      reason: Extract<ExpenseDomainErrorCode, "NOT_FOUND" | "CONFLICT">;
    };

export async function deleteExpense(
  userId: string,
  transactionId: string,
): Promise<DeleteExpenseResult> {
  const parsed = deleteExpenseSchema.parse({ transactionId });

  return db.transaction(async (tx) => {
    const [txRow] = await tx
      .select({
        id: transactions.id,
        accountId: transactions.accountId,
        signedAmount: transactions.signedAmount,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.id, parsed.transactionId),
          eq(transactions.userId, userId),
          eq(transactions.type, "expense"),
          eq(transactions.status, "active"),
          eq(transactions.kind, "standard"),
        ),
      )
      .limit(1);

    if (!txRow) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const [account] = await tx
      .select({
        id: accounts.id,
        type: accounts.type,
        currentBalance: accounts.currentBalance,
      })
      .from(accounts)
      .where(and(eq(accounts.id, txRow.accountId), eq(accounts.userId, userId)))
      .limit(1);

    if (!account) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const [deleted] = await tx
      .delete(transactions)
      .where(
        and(eq(transactions.id, txRow.id), eq(transactions.userId, userId)),
      )
      .returning({ id: transactions.id });

    if (!deleted) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const refundMinor =
      txRow.signedAmount < 0 ? -BigInt(txRow.signedAmount) : BigInt(0);
    let nextBalance = BigInt(account.currentBalance) + refundMinor;
    if (account.type === "credit_card" && nextBalance > BigInt(0)) {
      nextBalance = BigInt(0);
    }

    const [updatedAccount] = await tx
      .update(accounts)
      .set({ currentBalance: Number(nextBalance) })
      .where(
        and(
          eq(accounts.id, account.id),
          eq(accounts.userId, userId),
          eq(accounts.currentBalance, account.currentBalance),
        ),
      )
      .returning({ id: accounts.id });

    if (!updatedAccount) {
      throw new Error("Concurrent account balance modification detected.");
    }

    return { ok: true, id: deleted.id };
  });
}
