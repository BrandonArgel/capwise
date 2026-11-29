import { and, eq, isNotNull } from "drizzle-orm";
import {
  deleteTransferSchema,
  type TransferDomainErrorCode,
} from "@/features/transactions/schemas/transfer-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { transactions } from "@/shared/db/schema/transactions";

type DeleteTransferResult =
  | { ok: true; id: string }
  | {
      ok: false;
      reason: Extract<
        TransferDomainErrorCode,
        | "NOT_FOUND"
        | "CONFLICT"
        | "REVERSAL_INSUFFICIENT_FUNDS"
        | "REVERSAL_CREDIT_LIMIT_EXCEEDED"
      >;
    };

class TransferDeleteConflictError extends Error {}

export async function deleteTransfer(
  userId: string,
  transactionId: string,
): Promise<DeleteTransferResult> {
  const parsed = deleteTransferSchema.parse({ transactionId });

  try {
    return await db.transaction(async (tx) => {
      const [txRow] = await tx
        .select({
          id: transactions.id,
          accountId: transactions.accountId,
          destinationAccountId: transactions.destinationAccountId,
          signedAmount: transactions.signedAmount,
          destinationAmountMinorUnits: transactions.destinationAmountMinorUnits,
        })
        .from(transactions)
        .where(
          and(
            eq(transactions.id, parsed.transactionId),
            eq(transactions.userId, userId),
            eq(transactions.type, "transfer"),
            eq(transactions.status, "active"),
            eq(transactions.kind, "standard"),
            isNotNull(transactions.destinationAccountId),
          ),
        )
        .limit(1);

      if (!txRow || !txRow.destinationAccountId) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const [[fromAccount], [toAccount]] = await Promise.all([
        tx
          .select({
            id: accounts.id,
            type: accounts.type,
            currentBalance: accounts.currentBalance,
          })
          .from(accounts)
          .where(
            and(eq(accounts.id, txRow.accountId), eq(accounts.userId, userId)),
          )
          .limit(1),
        tx
          .select({
            id: accounts.id,
            type: accounts.type,
            currentBalance: accounts.currentBalance,
            creditLimit: accounts.creditLimit,
          })
          .from(accounts)
          .where(
            and(
              eq(accounts.id, txRow.destinationAccountId),
              eq(accounts.userId, userId),
            ),
          )
          .limit(1),
      ]);

      if (!fromAccount || !toAccount) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const debitAmountMinor =
        txRow.signedAmount < 0
          ? -BigInt(txRow.signedAmount)
          : BigInt(txRow.signedAmount);
      const creditAmountMinor =
        txRow.destinationAmountMinorUnits !== null
          ? BigInt(txRow.destinationAmountMinorUnits)
          : debitAmountMinor;

      let nextFromBalance =
        BigInt(fromAccount.currentBalance) + debitAmountMinor;
      if (fromAccount.type === "credit_card" && nextFromBalance > BigInt(0)) {
        nextFromBalance = BigInt(0);
      }

      const nextToBalance =
        BigInt(toAccount.currentBalance) - creditAmountMinor;
      if (
        (toAccount.type === "cash" || toAccount.type === "debit") &&
        nextToBalance < BigInt(0)
      ) {
        return { ok: false, reason: "REVERSAL_INSUFFICIENT_FUNDS" };
      }

      if (
        toAccount.type === "credit_card" &&
        BigInt(toAccount.creditLimit ?? 0) + nextToBalance < BigInt(0)
      ) {
        return { ok: false, reason: "REVERSAL_CREDIT_LIMIT_EXCEEDED" };
      }

      const [deleted] = await tx
        .delete(transactions)
        .where(
          and(
            eq(transactions.id, txRow.id),
            eq(transactions.userId, userId),
            eq(transactions.type, "transfer"),
            eq(transactions.status, "active"),
          ),
        )
        .returning({ id: transactions.id });

      if (!deleted) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const [updatedFrom] = await tx
        .update(accounts)
        .set({ currentBalance: Number(nextFromBalance) })
        .where(
          and(
            eq(accounts.id, fromAccount.id),
            eq(accounts.userId, userId),
            eq(accounts.currentBalance, fromAccount.currentBalance),
          ),
        )
        .returning({ id: accounts.id });

      if (!updatedFrom) {
        throw new TransferDeleteConflictError();
      }

      const [updatedTo] = await tx
        .update(accounts)
        .set({ currentBalance: Number(nextToBalance) })
        .where(
          and(
            eq(accounts.id, toAccount.id),
            eq(accounts.userId, userId),
            eq(accounts.currentBalance, toAccount.currentBalance),
          ),
        )
        .returning({ id: accounts.id });

      if (!updatedTo) {
        throw new TransferDeleteConflictError();
      }

      return { ok: true, id: deleted.id };
    });
  } catch (error) {
    if (error instanceof TransferDeleteConflictError) {
      return { ok: false, reason: "CONFLICT" };
    }
    throw error;
  }
}
