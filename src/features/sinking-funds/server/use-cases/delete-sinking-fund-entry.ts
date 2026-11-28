import { and, eq, inArray, isNull } from "drizzle-orm";
import {
  type SinkingFundDomainErrorCode,
  sinkingFundEntryIdSchema,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { db } from "@/shared/db";
import { accounts, sinkingFunds } from "@/shared/db/schema/accounts";
import { sinkingFundEntries } from "@/shared/db/schema/sinking-fund-entries";

type DeleteSinkingFundEntryResult =
  | { ok: true; id: string }
  | {
      ok: false;
      reason: Extract<
        SinkingFundDomainErrorCode,
        "NOT_FOUND" | "INSUFFICIENT_FUND_BALANCE" | "CONFLICT"
      >;
    };

class DeleteEntryConflictError extends Error {}

export async function deleteSinkingFundEntry(
  userId: string,
  entryId: string,
): Promise<DeleteSinkingFundEntryResult> {
  const parsed = sinkingFundEntryIdSchema.parse({ entryId });

  try {
    return await db.transaction(async (tx) => {
      const [entry] = await tx
        .select()
        .from(sinkingFundEntries)
        .where(
          and(
            eq(sinkingFundEntries.id, parsed.entryId),
            eq(sinkingFundEntries.userId, userId),
            eq(sinkingFundEntries.status, "active"),
            inArray(sinkingFundEntries.entryType, ["allocation", "release"]),
            isNull(sinkingFundEntries.transactionId),
          ),
        )
        .limit(1);

      if (!entry) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const [fund] = await tx
        .select()
        .from(sinkingFunds)
        .where(
          and(
            eq(sinkingFunds.id, entry.sinkingFundId),
            eq(sinkingFunds.userId, userId),
          ),
        )
        .limit(1);

      if (!fund) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const amount =
        entry.signedAmount < 0
          ? -BigInt(entry.signedAmount)
          : BigInt(entry.signedAmount);

      const isContribution = entry.entryType === "allocation";
      const nextFundAmount = isContribution
        ? BigInt(fund.currentAmount) - amount
        : BigInt(fund.currentAmount) + amount;

      if (nextFundAmount < BigInt(0)) {
        return { ok: false, reason: "INSUFFICIENT_FUND_BALANCE" };
      }

      const nextFundStatus =
        fund.archivedAt !== null
          ? "archived"
          : nextFundAmount >= BigInt(fund.targetAmount)
            ? "completed"
            : "active";

      const [deleted] = await tx
        .delete(sinkingFundEntries)
        .where(
          and(
            eq(sinkingFundEntries.id, entry.id),
            eq(sinkingFundEntries.userId, userId),
            eq(sinkingFundEntries.status, "active"),
          ),
        )
        .returning({ id: sinkingFundEntries.id });

      if (!deleted) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const [updatedFund] = await tx
        .update(sinkingFunds)
        .set({
          currentAmount: Number(nextFundAmount),
          status: nextFundStatus,
        })
        .where(
          and(
            eq(sinkingFunds.id, fund.id),
            eq(sinkingFunds.userId, userId),
            eq(sinkingFunds.currentAmount, fund.currentAmount),
          ),
        )
        .returning({ id: sinkingFunds.id });

      if (!updatedFund) {
        throw new DeleteEntryConflictError();
      }

      if (!isContribution && entry.accountId) {
        const [account] = await tx
          .select({
            id: accounts.id,
            type: accounts.type,
            currentBalance: accounts.currentBalance,
          })
          .from(accounts)
          .where(
            and(eq(accounts.id, entry.accountId), eq(accounts.userId, userId)),
          )
          .limit(1);

        if (account) {
          let nextAccountBalance = BigInt(account.currentBalance) + amount;
          if (
            account.type === "credit_card" &&
            nextAccountBalance > BigInt(0)
          ) {
            nextAccountBalance = BigInt(0);
          }

          const [updatedAccount] = await tx
            .update(accounts)
            .set({ currentBalance: Number(nextAccountBalance) })
            .where(
              and(
                eq(accounts.id, account.id),
                eq(accounts.userId, userId),
                eq(accounts.currentBalance, account.currentBalance),
              ),
            )
            .returning({ id: accounts.id });

          if (!updatedAccount) {
            throw new DeleteEntryConflictError();
          }
        }
      }

      return { ok: true, id: deleted.id };
    });
  } catch (error) {
    if (error instanceof DeleteEntryConflictError) {
      return { ok: false, reason: "CONFLICT" };
    }
    throw error;
  }
}
