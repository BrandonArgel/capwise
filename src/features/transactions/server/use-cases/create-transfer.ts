import { and, eq, isNull } from "drizzle-orm";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import {
  type CreatedTransferDto,
  type CreateTransferInput,
  createTransferSchema,
  type TransferDomainErrorCode,
} from "@/features/transactions/schemas/transfer-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { transactions } from "@/shared/db/schema/transactions";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

type CreateTransferResult =
  | { ok: true; transfer: CreatedTransferDto }
  | { ok: false; reason: TransferDomainErrorCode };

class TransferConflictError extends Error {}

export async function createTransfer(
  userId: string,
  rawInput: CreateTransferInput,
): Promise<CreateTransferResult> {
  const input = createTransferSchema.parse(rawInput);

  if (input.fromAccountId === input.toAccountId) {
    return { ok: false, reason: "SAME_ACCOUNT" };
  }

  try {
    return await db.transaction(async (tx) => {
      const [[fromAccount], [toAccount]] = await Promise.all([
        tx
          .select()
          .from(accounts)
          .where(
            and(
              eq(accounts.id, input.fromAccountId),
              eq(accounts.userId, userId),
              isNull(accounts.archivedAt),
            ),
          )
          .limit(1),
        tx
          .select()
          .from(accounts)
          .where(
            and(
              eq(accounts.id, input.toAccountId),
              eq(accounts.userId, userId),
              isNull(accounts.archivedAt),
            ),
          )
          .limit(1),
      ]);

      if (!fromAccount || !toAccount) {
        return { ok: false, reason: "ACCOUNT_NOT_FOUND" };
      }

      if (fromAccount.type !== "cash" && fromAccount.type !== "debit") {
        return { ok: false, reason: "INVALID_SOURCE_ACCOUNT" };
      }

      if (fromAccount.currencyCode !== toAccount.currencyCode) {
        return { ok: false, reason: "CURRENCY_MISMATCH" };
      }

      const amount = BigInt(input.amountMinorUnits);
      const nextFromBalance = BigInt(fromAccount.currentBalance) - amount;
      if (nextFromBalance < BigInt(0)) {
        return { ok: false, reason: "INSUFFICIENT_FUNDS" };
      }

      const nextToBalance = BigInt(toAccount.currentBalance) + amount;
      if (toAccount.type === "credit_card" && nextToBalance > BigInt(0)) {
        return { ok: false, reason: "EXCEEDS_CREDIT_DEBT" };
      }

      const [updatedFrom] = await tx
        .update(accounts)
        .set({ currentBalance: Number(nextFromBalance) })
        .where(
          and(
            eq(accounts.id, fromAccount.id),
            eq(accounts.userId, userId),
            isNull(accounts.archivedAt),
            eq(accounts.currentBalance, fromAccount.currentBalance),
          ),
        )
        .returning({ id: accounts.id });

      if (!updatedFrom) {
        return { ok: false, reason: "CONFLICT" };
      }

      const [updatedTo] = await tx
        .update(accounts)
        .set({ currentBalance: Number(nextToBalance) })
        .where(
          and(
            eq(accounts.id, toAccount.id),
            eq(accounts.userId, userId),
            isNull(accounts.archivedAt),
            eq(accounts.currentBalance, toAccount.currentBalance),
          ),
        )
        .returning({ id: accounts.id });

      if (!updatedTo) {
        throw new TransferConflictError();
      }

      const signedAmount = -input.amountMinorUnits;
      const note =
        input.description && input.description.length > 0
          ? input.description
          : null;

      const [created] = await tx
        .insert(transactions)
        .values({
          userId,
          accountId: fromAccount.id,
          destinationAccountId: toAccount.id,
          categoryId: null,
          sinkingFundId: null,
          fixedExpenseId: null,
          transferGroupId: crypto.randomUUID(),
          type: "transfer",
          kind: "standard",
          status: "active",
          signedAmount,
          currencyCode: fromAccount.currencyCode,
          baseSignedAmount: signedAmount,
          baseCurrencyCode: fromAccount.currencyCode,
          exchangeRateMicros: null,
          occurredOn: input.occurredAt,
          note,
        })
        .returning();

      if (!created) {
        throw new Error("Failed to insert transfer transaction.");
      }

      const currencyCode = isSupportedAccountCurrencyCode(created.currencyCode)
        ? created.currencyCode
        : DEFAULT_CURRENCY_CODE;

      return {
        ok: true,
        transfer: {
          id: created.id,
          fromAccountId: fromAccount.id,
          toAccountId: toAccount.id,
          amountMinorUnits: input.amountMinorUnits,
          currencyCode,
          occurredOn: created.occurredOn,
          description: created.note,
        },
      };
    });
  } catch (error) {
    if (error instanceof TransferConflictError) {
      return { ok: false, reason: "CONFLICT" };
    }
    throw error;
  }
}
