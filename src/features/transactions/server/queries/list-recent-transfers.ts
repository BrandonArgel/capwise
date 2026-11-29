import { and, desc, eq, isNotNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import type { RecentTransferDto } from "@/features/transactions/schemas/transfer-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { transactions } from "@/shared/db/schema/transactions";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

export async function listRecentTransfers(
  userId: string,
  limit = 10,
): Promise<RecentTransferDto[]> {
  const sourceAccount = alias(accounts, "source_account");
  const destinationAccount = alias(accounts, "destination_account");

  const rows = await db
    .select({
      id: transactions.id,
      fromAccountId: transactions.accountId,
      fromAccountName: sourceAccount.name,
      fromAccountType: sourceAccount.type,
      toAccountId: destinationAccount.id,
      toAccountName: destinationAccount.name,
      toAccountType: destinationAccount.type,
      signedAmount: transactions.signedAmount,
      destinationAmountMinorUnits: transactions.destinationAmountMinorUnits,
      currencyCode: transactions.currencyCode,
      destinationCurrencyCode: destinationAccount.currencyCode,
      occurredOn: transactions.occurredOn,
      note: transactions.note,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .innerJoin(sourceAccount, eq(transactions.accountId, sourceAccount.id))
    .innerJoin(
      destinationAccount,
      eq(transactions.destinationAccountId, destinationAccount.id),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "transfer"),
        eq(transactions.status, "active"),
        isNotNull(transactions.destinationAccountId),
      ),
    )
    .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
    .limit(limit);

  return rows.map((row) => {
    const currencyCode = isSupportedAccountCurrencyCode(row.currencyCode)
      ? row.currencyCode
      : DEFAULT_CURRENCY_CODE;
    const destinationCurrencyCode = isSupportedAccountCurrencyCode(
      row.destinationCurrencyCode,
    )
      ? row.destinationCurrencyCode
      : currencyCode;

    return {
      id: row.id,
      fromAccountId: row.fromAccountId,
      fromAccountName: row.fromAccountName,
      fromAccountType: row.fromAccountType,
      toAccountId: row.toAccountId,
      toAccountName: row.toAccountName,
      toAccountType: row.toAccountType,
      amountMinorUnits:
        row.signedAmount < 0
          ? Number(-BigInt(row.signedAmount))
          : Number(BigInt(row.signedAmount)),
      currencyCode,
      destinationAmountMinorUnits: row.destinationAmountMinorUnits,
      destinationCurrencyCode,
      occurredOn: row.occurredOn,
      description: row.note,
      createdAt: row.createdAt.toISOString(),
    };
  });
}
