import { eq } from "drizzle-orm";
import {
  isSupportedTwoDecimalCurrency,
  type SettingsOverviewDto,
} from "@/features/settings/schemas/settings-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { authAccounts, users } from "@/shared/db/schema/auth";
import { budgetPeriods } from "@/shared/db/schema/budgets";
import { transactions } from "@/shared/db/schema/transactions";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

export async function getSettingsOverview(
  userId: string,
): Promise<SettingsOverviewDto | null> {
  const [
    [owner],
    [existingAccount],
    [existingPeriod],
    [existingTx],
    userAuthAccounts,
  ] = await Promise.all([
    db
      .select({
        name: users.name,
        email: users.email,
        emailVerified: users.emailVerified,
        baseCurrency: users.baseCurrency,
        budgetCycleStartDay: users.budgetCycleStartDay,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),
    db
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.userId, userId))
      .limit(1),
    db
      .select({ id: budgetPeriods.id })
      .from(budgetPeriods)
      .where(eq(budgetPeriods.userId, userId))
      .limit(1),
    db
      .select({ id: transactions.id })
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .limit(1),
    db
      .select({
        id: authAccounts.id,
        providerId: authAccounts.providerId,
        password: authAccounts.password,
      })
      .from(authAccounts)
      .where(eq(authAccounts.userId, userId)),
  ]);

  if (!owner) {
    return null;
  }

  const hasPasswordAccount = userAuthAccounts.some(
    (entry) => entry.providerId === "credential" || entry.password !== null,
  );
  const linkedAccounts = userAuthAccounts.map((entry) => ({
    id: entry.id,
    providerId: entry.providerId,
  }));
  const linkedProviders = Array.from(
    new Set(userAuthAccounts.map((entry) => entry.providerId)),
  );

  return {
    name: owner.name,
    email: owner.email,
    emailVerified: owner.emailVerified,
    baseCurrency: isSupportedTwoDecimalCurrency(owner.baseCurrency)
      ? owner.baseCurrency
      : DEFAULT_CURRENCY_CODE,
    budgetCycleStartDay: owner.budgetCycleStartDay,
    hasFinancialData: Boolean(existingAccount || existingPeriod || existingTx),
    hasPasswordAccount,
    linkedProviders,
    linkedAccounts,
  };
}
