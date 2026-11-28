import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import {
  computeFundProgressPercent,
  computeRemainingMinorUnits,
  computeSuggestedMonthlyContribution,
} from "@/features/sinking-funds/lib/sinking-fund-math";
import type {
  SinkingFundCategoryOptionDto,
  SinkingFundDto,
  SinkingFundEntryDto,
  SinkingFundLiquidAccountOptionDto,
  SinkingFundsOverviewDto,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { ACCENT_COLORS_VALUES, isAccentColor } from "@/shared/config/colors";
import { db } from "@/shared/db";
import { accounts, sinkingFunds } from "@/shared/db/schema/accounts";
import { users } from "@/shared/db/schema/auth";
import { budgetCategories } from "@/shared/db/schema/budgets";
import { sinkingFundEntries } from "@/shared/db/schema/sinking-fund-entries";
import { transactions } from "@/shared/db/schema/transactions";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import type { CurrencyCode } from "@/shared/i18n/currencies";

function resolveCurrencyCode(rawCode: string | null | undefined): CurrencyCode {
  return isSupportedAccountCurrencyCode(rawCode)
    ? rawCode
    : DEFAULT_CURRENCY_CODE;
}

function resolveCategoryColor(
  rawColor: string | null | undefined,
): string | null {
  return isAccentColor(rawColor) ? ACCENT_COLORS_VALUES[rawColor] : null;
}

export async function listSinkingFundsOverview(
  userId: string,
  options?: { baseCurrency?: CurrencyCode },
): Promise<SinkingFundsOverviewDto> {
  const nowUtc = new Date();

  const [
    [owner],
    fundRows,
    entryFundRefs,
    txFundRefs,
    recentEntryRows,
    liquidAccountRows,
    categoryRows,
  ] = await Promise.all([
    options?.baseCurrency
      ? Promise.resolve([{ baseCurrency: options.baseCurrency }])
      : db
          .select({ baseCurrency: users.baseCurrency })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1),
    db
      .select({
        id: sinkingFunds.id,
        name: sinkingFunds.name,
        currencyCode: sinkingFunds.currencyCode,
        targetAmount: sinkingFunds.targetAmount,
        currentAmount: sinkingFunds.currentAmount,
        targetDate: sinkingFunds.targetDate,
        categoryId: sinkingFunds.categoryId,
        categoryName: budgetCategories.name,
        categoryColor: budgetCategories.color,
        color: sinkingFunds.color,
        archivedAt: sinkingFunds.archivedAt,
        createdAt: sinkingFunds.createdAt,
        updatedAt: sinkingFunds.updatedAt,
      })
      .from(sinkingFunds)
      .leftJoin(
        budgetCategories,
        eq(sinkingFunds.categoryId, budgetCategories.id),
      )
      .where(eq(sinkingFunds.userId, userId))
      .orderBy(
        sql`${sinkingFunds.archivedAt} IS NOT NULL ASC`,
        desc(sinkingFunds.createdAt),
      ),
    db
      .selectDistinct({ sinkingFundId: sinkingFundEntries.sinkingFundId })
      .from(sinkingFundEntries)
      .where(eq(sinkingFundEntries.userId, userId)),
    db
      .selectDistinct({ sinkingFundId: transactions.sinkingFundId })
      .from(transactions)
      .where(eq(transactions.userId, userId)),
    db
      .select({
        id: sinkingFundEntries.id,
        sinkingFundId: sinkingFundEntries.sinkingFundId,
        sinkingFundName: sinkingFunds.name,
        entryType: sinkingFundEntries.entryType,
        signedAmount: sinkingFundEntries.signedAmount,
        currencyCode: sinkingFunds.currencyCode,
        accountId: sinkingFundEntries.accountId,
        accountName: accounts.name,
        note: sinkingFundEntries.note,
        occurredOn: sinkingFundEntries.occurredOn,
        createdAt: sinkingFundEntries.createdAt,
      })
      .from(sinkingFundEntries)
      .innerJoin(
        sinkingFunds,
        eq(sinkingFundEntries.sinkingFundId, sinkingFunds.id),
      )
      .leftJoin(accounts, eq(sinkingFundEntries.accountId, accounts.id))
      .where(
        and(
          eq(sinkingFundEntries.userId, userId),
          eq(sinkingFundEntries.status, "active"),
          inArray(sinkingFundEntries.entryType, ["allocation", "release"]),
        ),
      )
      .orderBy(
        desc(sinkingFundEntries.occurredOn),
        desc(sinkingFundEntries.createdAt),
      )
      .limit(15),
    db
      .select({
        id: accounts.id,
        name: accounts.name,
        type: accounts.type,
        currencyCode: accounts.currencyCode,
        currentBalance: accounts.currentBalance,
      })
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          inArray(accounts.type, ["cash", "debit"]),
          isNull(accounts.archivedAt),
        ),
      )
      .orderBy(asc(accounts.name)),
    db
      .select({
        id: budgetCategories.id,
        name: budgetCategories.name,
        color: budgetCategories.color,
      })
      .from(budgetCategories)
      .where(
        and(
          eq(budgetCategories.userId, userId),
          isNull(budgetCategories.archivedAt),
        ),
      )
      .orderBy(asc(budgetCategories.name)),
  ]);

  const fundsWithHistory = new Set<string>();
  for (const ref of entryFundRefs) {
    fundsWithHistory.add(ref.sinkingFundId);
  }
  for (const ref of txFundRefs) {
    if (ref.sinkingFundId) {
      fundsWithHistory.add(ref.sinkingFundId);
    }
  }

  const funds: SinkingFundDto[] = fundRows.map((row) => {
    const progress = computeFundProgressPercent(
      row.currentAmount,
      row.targetAmount,
    );
    const remainingAmountMinorUnits = computeRemainingMinorUnits(
      row.currentAmount,
      row.targetAmount,
    );
    const suggestedMonthlyContributionMinorUnits =
      row.archivedAt === null
        ? computeSuggestedMonthlyContribution(
            remainingAmountMinorUnits,
            row.targetDate,
            nowUtc,
          )
        : null;

    return {
      id: row.id,
      name: row.name,
      currencyCode: resolveCurrencyCode(row.currencyCode),
      targetAmountMinorUnits: row.targetAmount,
      currentAmountMinorUnits: row.currentAmount,
      remainingAmountMinorUnits,
      progressPercent: progress.rawPercent,
      clampedProgressPercent: progress.clampedPercent,
      isOverfunded: progress.isOverfunded,
      overfundedMinorUnits: progress.overfundedMinorUnits,
      targetDate: row.targetDate,
      suggestedMonthlyContributionMinorUnits,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      categoryColor: resolveCategoryColor(row.categoryColor),
      color: isAccentColor(row.color) ? row.color : null,
      canDelete: !fundsWithHistory.has(row.id),
      isArchived: row.archivedAt !== null,
      archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const recentEntries: SinkingFundEntryDto[] = recentEntryRows.map((row) => ({
    id: row.id,
    sinkingFundId: row.sinkingFundId,
    sinkingFundName: row.sinkingFundName,
    type: row.entryType === "release" ? "withdrawal" : "contribution",
    amountMinorUnits:
      row.signedAmount < 0
        ? Number(-BigInt(row.signedAmount))
        : Number(BigInt(row.signedAmount)),
    currencyCode: resolveCurrencyCode(row.currencyCode),
    accountId: row.accountId,
    accountName: row.accountName,
    note: row.note,
    occurredOn: row.occurredOn,
    createdAt: row.createdAt.toISOString(),
  }));

  const liquidAccounts: SinkingFundLiquidAccountOptionDto[] = liquidAccountRows
    .filter(
      (acc): acc is typeof acc & { type: "cash" | "debit" } =>
        acc.type === "cash" || acc.type === "debit",
    )
    .map((acc) => ({
      id: acc.id,
      name: acc.name,
      type: acc.type,
      currencyCode: resolveCurrencyCode(acc.currencyCode),
      currentBalanceMinorUnits: acc.currentBalance,
    }));

  const categories: SinkingFundCategoryOptionDto[] = categoryRows.map(
    (cat) => ({
      id: cat.id,
      name: cat.name,
      color: resolveCategoryColor(cat.color),
    }),
  );

  const primaryCurrencyCode =
    options?.baseCurrency ?? resolveCurrencyCode(owner?.baseCurrency);
  const activeFunds = funds.filter((fund) => !fund.isArchived);
  const primaryActiveFunds = activeFunds.filter(
    (fund) => fund.currencyCode === primaryCurrencyCode,
  );

  let totalSaved = BigInt(0);
  let totalTarget = BigInt(0);
  let totalSuggestedMonthly = BigInt(0);

  for (const fund of primaryActiveFunds) {
    totalSaved += BigInt(fund.currentAmountMinorUnits);
    totalTarget += BigInt(fund.targetAmountMinorUnits);
    if (fund.suggestedMonthlyContributionMinorUnits !== null) {
      totalSuggestedMonthly += BigInt(
        fund.suggestedMonthlyContributionMinorUnits,
      );
    }
  }

  const overallProgress = computeFundProgressPercent(
    Number(totalSaved),
    Number(totalTarget),
  );

  return {
    funds,
    recentEntries,
    liquidAccounts,
    categories,
    primaryCurrencyCode,
    totalSavedMinorUnits: Number(totalSaved),
    totalTargetMinorUnits: Number(totalTarget),
    overallProgressPercent: overallProgress.clampedPercent,
    totalSuggestedMonthlyMinorUnits: Number(totalSuggestedMonthly),
    activeFundsCount: activeFunds.length,
    archivedFundsCount: funds.length - activeFunds.length,
  };
}
