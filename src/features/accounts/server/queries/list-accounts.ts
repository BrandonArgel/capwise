import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type {
  AccountDto,
  CurrencyAccountSummary,
} from "@/features/accounts/schemas/account-schema";
import {
  mapAccountRowToDto,
  summarizeAccountsByCurrency,
} from "@/features/accounts/utils/account-math";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { installmentPlans } from "@/shared/db/schema/installments";
import { transactions } from "@/shared/db/schema/transactions";
import type { CurrencyCode } from "@/shared/i18n/currencies";

interface ListAccountsResult {
  accounts: AccountDto[];
  summariesByCurrency: CurrencyAccountSummary[];
}

export async function listAccounts(
  userId: string,
  options?: {
    includeArchived?: boolean;
    baseCurrency?: CurrencyCode;
  },
): Promise<ListAccountsResult> {
  const includeArchived = options?.includeArchived ?? false;

  const whereClause = includeArchived
    ? eq(accounts.userId, userId)
    : and(eq(accounts.userId, userId), isNull(accounts.archivedAt));

  const [rows, txAccountRefs, installmentAccountRefs] = await Promise.all([
    db
      .select()
      .from(accounts)
      .where(whereClause)
      .orderBy(
        sql`${accounts.archivedAt} IS NOT NULL ASC`,
        desc(accounts.createdAt),
      ),
    db
      .selectDistinct({
        accountId: transactions.accountId,
        destinationAccountId: transactions.destinationAccountId,
      })
      .from(transactions)
      .where(eq(transactions.userId, userId)),
    db
      .selectDistinct({
        accountId: installmentPlans.accountId,
      })
      .from(installmentPlans)
      .where(eq(installmentPlans.userId, userId)),
  ]);

  const accountsWithHistory = new Set<string>();
  for (const ref of txAccountRefs) {
    accountsWithHistory.add(ref.accountId);
    if (ref.destinationAccountId) {
      accountsWithHistory.add(ref.destinationAccountId);
    }
  }
  for (const ref of installmentAccountRefs) {
    accountsWithHistory.add(ref.accountId);
  }

  const mappedAccounts = rows.map((row) =>
    mapAccountRowToDto(row, { canDelete: !accountsWithHistory.has(row.id) }),
  );
  const summariesByCurrency = summarizeAccountsByCurrency(
    mappedAccounts,
    options?.baseCurrency,
  );

  return {
    accounts: mappedAccounts,
    summariesByCurrency,
  };
}
