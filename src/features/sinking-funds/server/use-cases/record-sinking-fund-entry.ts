import { and, eq, isNull } from "drizzle-orm";
import {
  type RecordSinkingFundEntryInput,
  recordSinkingFundEntrySchema,
  type SinkingFundDomainErrorCode,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { db } from "@/shared/db";
import { accounts, sinkingFunds } from "@/shared/db/schema/accounts";
import { sinkingFundEntries } from "@/shared/db/schema/sinking-fund-entries";

type RecordSinkingFundEntryResult =
  | { ok: true; id: string; sinkingFundId: string }
  | { ok: false; reason: SinkingFundDomainErrorCode };

class SinkingFundEntryConflictError extends Error {}

export async function recordSinkingFundEntry(
  userId: string,
  rawInput: RecordSinkingFundEntryInput,
): Promise<RecordSinkingFundEntryResult> {
  const input = recordSinkingFundEntrySchema.parse(rawInput);

  try {
    return await db.transaction(async (tx) => {
      const [fund] = await tx
        .select()
        .from(sinkingFunds)
        .where(
          and(
            eq(sinkingFunds.id, input.sinkingFundId),
            eq(sinkingFunds.userId, userId),
          ),
        )
        .limit(1);

      if (!fund) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      if (fund.archivedAt !== null || fund.status === "archived") {
        return { ok: false, reason: "ARCHIVED" };
      }

      const amount = BigInt(input.amountMinorUnits);
      const trimmedNote =
        input.note && input.note.trim().length > 0 ? input.note.trim() : null;

      if (input.type === "contribution") {
        const nextAmount = BigInt(fund.currentAmount) + amount;
        const nextStatus =
          nextAmount >= BigInt(fund.targetAmount) ? "completed" : "active";

        const [updatedFund] = await tx
          .update(sinkingFunds)
          .set({
            currentAmount: Number(nextAmount),
            status: nextStatus,
          })
          .where(
            and(
              eq(sinkingFunds.id, fund.id),
              eq(sinkingFunds.userId, userId),
              isNull(sinkingFunds.archivedAt),
              eq(sinkingFunds.currentAmount, fund.currentAmount),
            ),
          )
          .returning({ id: sinkingFunds.id });

        if (!updatedFund) {
          return { ok: false, reason: "CONFLICT" };
        }

        const [created] = await tx
          .insert(sinkingFundEntries)
          .values({
            sinkingFundId: fund.id,
            userId,
            budgetPeriodId: null,
            transactionId: null,
            accountId: null,
            entryType: "allocation",
            status: "active",
            signedAmount: input.amountMinorUnits,
            note: trimmedNote,
            occurredOn: input.occurredAt,
          })
          .returning({ id: sinkingFundEntries.id });

        if (!created) {
          throw new Error("Failed to insert sinking fund contribution.");
        }

        return { ok: true, id: created.id, sinkingFundId: fund.id };
      }

      const nextAmount = BigInt(fund.currentAmount) - amount;
      if (nextAmount < BigInt(0)) {
        return { ok: false, reason: "INSUFFICIENT_FUND_BALANCE" };
      }

      let linkedAccountId: string | null = null;
      if (input.accountId) {
        const [account] = await tx
          .select()
          .from(accounts)
          .where(
            and(
              eq(accounts.id, input.accountId),
              eq(accounts.userId, userId),
              isNull(accounts.archivedAt),
            ),
          )
          .limit(1);

        if (!account) {
          return { ok: false, reason: "ACCOUNT_NOT_FOUND" };
        }

        if (account.type !== "cash" && account.type !== "debit") {
          return { ok: false, reason: "INVALID_ACCOUNT_TYPE" };
        }

        if (account.currencyCode !== fund.currencyCode) {
          return { ok: false, reason: "CURRENCY_MISMATCH" };
        }

        const nextAccountBalance = BigInt(account.currentBalance) - amount;
        if (nextAccountBalance < BigInt(0)) {
          return { ok: false, reason: "INSUFFICIENT_FUNDS" };
        }

        const [updatedAccount] = await tx
          .update(accounts)
          .set({ currentBalance: Number(nextAccountBalance) })
          .where(
            and(
              eq(accounts.id, account.id),
              eq(accounts.userId, userId),
              isNull(accounts.archivedAt),
              eq(accounts.currentBalance, account.currentBalance),
            ),
          )
          .returning({ id: accounts.id });

        if (!updatedAccount) {
          return { ok: false, reason: "CONFLICT" };
        }

        linkedAccountId = account.id;
      }

      const nextStatus =
        nextAmount >= BigInt(fund.targetAmount) ? "completed" : "active";

      const [updatedFund] = await tx
        .update(sinkingFunds)
        .set({
          currentAmount: Number(nextAmount),
          status: nextStatus,
        })
        .where(
          and(
            eq(sinkingFunds.id, fund.id),
            eq(sinkingFunds.userId, userId),
            isNull(sinkingFunds.archivedAt),
            eq(sinkingFunds.currentAmount, fund.currentAmount),
          ),
        )
        .returning({ id: sinkingFunds.id });

      if (!updatedFund) {
        throw new SinkingFundEntryConflictError();
      }

      const [created] = await tx
        .insert(sinkingFundEntries)
        .values({
          sinkingFundId: fund.id,
          userId,
          budgetPeriodId: null,
          transactionId: null,
          accountId: linkedAccountId,
          entryType: "release",
          status: "active",
          signedAmount: -input.amountMinorUnits,
          note: trimmedNote,
          occurredOn: input.occurredAt,
        })
        .returning({ id: sinkingFundEntries.id });

      if (!created) {
        throw new Error("Failed to insert sinking fund withdrawal.");
      }

      return { ok: true, id: created.id, sinkingFundId: fund.id };
    });
  } catch (error) {
    if (error instanceof SinkingFundEntryConflictError) {
      return { ok: false, reason: "CONFLICT" };
    }
    throw error;
  }
}
