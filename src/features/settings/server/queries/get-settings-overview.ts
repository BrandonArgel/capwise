import { and, eq, isNotNull, or } from "drizzle-orm";
import {
  isSupportedTwoDecimalCurrency,
  type SettingsOverviewDto,
} from "@/features/settings/schemas/settings-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { account, user } from "@/shared/db/schema/auth";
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
    [credentialAccount],
  ] = await Promise.all([
    db
      .select({
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        baseCurrency: user.baseCurrency,
        budgetCycleStartDay: user.budgetCycleStartDay,
      })
      .from(user)
      .where(eq(user.id, userId))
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
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, userId),
          or(eq(account.providerId, "credential"), isNotNull(account.password)),
        ),
      )
      .limit(1),
  ]);

  if (!owner) {
    return null;
  }

  return {
    name: owner.name,
    email: owner.email,
    emailVerified: owner.emailVerified,
    baseCurrency: isSupportedTwoDecimalCurrency(owner.baseCurrency)
      ? owner.baseCurrency
      : DEFAULT_CURRENCY_CODE,
    budgetCycleStartDay: owner.budgetCycleStartDay,
    hasFinancialData: Boolean(existingAccount || existingPeriod || existingTx),
    hasPasswordAccount: Boolean(credentialAccount),
  };
}
