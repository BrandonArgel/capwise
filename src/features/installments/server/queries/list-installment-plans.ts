import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import {
  buildMonthlyProjection,
  computeCurrentPeriodInstallmentMinorUnits,
  computeEstimatedPayoffMonth,
  computeInstallmentSchedule,
  computeRemainingAmountMinorUnits,
} from "@/features/installments/lib/installment-math";
import type {
  InstallmentCategoryOptionDto,
  InstallmentCreditCardOptionDto,
  InstallmentPlanDto,
  InstallmentsOverviewDto,
} from "@/features/installments/schemas/installment-schema";
import { ACCENT_COLORS_VALUES, isAccentColor } from "@/shared/config/colors";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { users } from "@/shared/db/schema/auth";
import { budgetCategories } from "@/shared/db/schema/budgets";
import { installmentPlans } from "@/shared/db/schema/installments";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import type { CurrencyCode } from "@/shared/i18n/currencies";

function resolveCurrencyCode(rawCode: string | null | undefined): CurrencyCode {
  return isSupportedAccountCurrencyCode(rawCode)
    ? rawCode
    : DEFAULT_CURRENCY_CODE;
}

function resolveAccentColor(
  rawColor: string | null | undefined,
): string | null {
  return isAccentColor(rawColor) ? ACCENT_COLORS_VALUES[rawColor] : null;
}

export async function listInstallmentPlans(
  userId: string,
  options?: { baseCurrency?: CurrencyCode },
): Promise<InstallmentsOverviewDto> {
  const now = new Date();

  const [[owner], planRows, creditCardRows, categoryRows] = await Promise.all([
    options?.baseCurrency
      ? Promise.resolve([{ baseCurrency: options.baseCurrency }])
      : db
          .select({ baseCurrency: users.baseCurrency })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1),
    db
      .select({
        id: installmentPlans.id,
        accountId: installmentPlans.accountId,
        accountName: accounts.name,
        accountColor: accounts.color,
        categoryId: installmentPlans.categoryId,
        categoryName: budgetCategories.name,
        categoryColor: budgetCategories.color,
        description: installmentPlans.description,
        currencyCode: installmentPlans.currencyCode,
        totalAmount: installmentPlans.totalAmount,
        totalInstallments: installmentPlans.totalInstallments,
        paidInstallments: installmentPlans.paidInstallments,
        purchaseDate: installmentPlans.purchaseDate,
        status: installmentPlans.status,
        settledAt: installmentPlans.settledAt,
        createdAt: installmentPlans.createdAt,
      })
      .from(installmentPlans)
      .innerJoin(accounts, eq(installmentPlans.accountId, accounts.id))
      .leftJoin(
        budgetCategories,
        eq(installmentPlans.categoryId, budgetCategories.id),
      )
      .where(eq(installmentPlans.userId, userId))
      .orderBy(
        sql`${installmentPlans.status} = 'active' DESC`,
        desc(installmentPlans.createdAt),
      ),
    db
      .select({
        id: accounts.id,
        name: accounts.name,
        currencyCode: accounts.currencyCode,
        currentBalance: accounts.currentBalance,
        creditLimit: accounts.creditLimit,
        color: accounts.color,
      })
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          eq(accounts.type, "credit_card"),
          isNull(accounts.archivedAt),
        ),
      )
      .orderBy(desc(accounts.createdAt)),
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

  const plans: InstallmentPlanDto[] = planRows.map((row) => {
    const schedule = computeInstallmentSchedule(
      row.totalAmount,
      row.totalInstallments,
    );
    const remainingAmountMinorUnits =
      row.status === "settled"
        ? 0
        : computeRemainingAmountMinorUnits(
            row.totalAmount,
            row.totalInstallments,
            row.paidInstallments,
          );
    const currentInstallmentMinorUnits =
      computeCurrentPeriodInstallmentMinorUnits(
        row.totalAmount,
        row.totalInstallments,
        row.paidInstallments,
        row.status,
      );
    const paidAmountMinorUnits = Number(
      BigInt(row.totalAmount) - BigInt(remainingAmountMinorUnits),
    );
    const remainingInstallments =
      row.status === "settled"
        ? 0
        : Math.max(0, row.totalInstallments - row.paidInstallments);
    const progressPercent =
      row.status === "settled"
        ? 100
        : row.totalInstallments > 0
          ? Math.min(
              100,
              Math.round((row.paidInstallments * 100) / row.totalInstallments),
            )
          : 0;

    return {
      id: row.id,
      accountId: row.accountId,
      accountName: row.accountName,
      accountColor: resolveAccentColor(row.accountColor),
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      categoryColor: resolveAccentColor(row.categoryColor),
      description: row.description,
      currencyCode: resolveCurrencyCode(row.currencyCode),
      totalAmountMinorUnits: row.totalAmount,
      totalInstallments: row.totalInstallments,
      paidInstallments: row.paidInstallments,
      remainingInstallments,
      firstInstallmentMinorUnits: schedule.firstInstallmentMinorUnits,
      baseInstallmentMinorUnits: schedule.baseInstallmentMinorUnits,
      currentInstallmentMinorUnits,
      remainingAmountMinorUnits,
      paidAmountMinorUnits,
      progressPercent,
      purchaseDate: row.purchaseDate,
      estimatedPayoffMonth: computeEstimatedPayoffMonth(
        row.purchaseDate,
        row.totalInstallments,
        row.paidInstallments,
        now,
        row.settledAt,
      ),
      status: row.status,
      settledAt: row.settledAt ? row.settledAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  });

  const creditCardAccounts: InstallmentCreditCardOptionDto[] =
    creditCardRows.map((card) => {
      const creditLimitMinorUnits = card.creditLimit ?? 0;
      const availableCreditMinorUnits = Number(
        BigInt(creditLimitMinorUnits) + BigInt(card.currentBalance),
      );
      return {
        id: card.id,
        name: card.name,
        currencyCode: resolveCurrencyCode(card.currencyCode),
        currentBalanceMinorUnits: card.currentBalance,
        creditLimitMinorUnits,
        availableCreditMinorUnits,
        color: resolveAccentColor(card.color),
      };
    });

  const categories: InstallmentCategoryOptionDto[] = categoryRows.map(
    (cat) => ({
      id: cat.id,
      name: cat.name,
      color: resolveAccentColor(cat.color),
    }),
  );

  const resolvedBaseCurrency =
    options?.baseCurrency ?? resolveCurrencyCode(owner?.baseCurrency);
  const activePlans = plans.filter((plan) => plan.status === "active");
  const hasActiveInBase = activePlans.some(
    (plan) => plan.currencyCode === resolvedBaseCurrency,
  );
  const primaryCurrencyCode = hasActiveInBase
    ? resolvedBaseCurrency
    : (activePlans[0]?.currencyCode ??
      creditCardAccounts[0]?.currencyCode ??
      resolvedBaseCurrency);

  const primaryActivePlans = activePlans.filter(
    (plan) => plan.currencyCode === primaryCurrencyCode,
  );

  let totalMonthlyCommitment = BigInt(0);
  let totalRemainingDebt = BigInt(0);

  for (const plan of primaryActivePlans) {
    totalMonthlyCommitment += BigInt(plan.currentInstallmentMinorUnits);
    totalRemainingDebt += BigInt(plan.remainingAmountMinorUnits);
  }

  const projection = buildMonthlyProjection(primaryActivePlans, 12, now);

  return {
    plans,
    primaryCurrencyCode,
    totalMonthlyCommitmentMinorUnits: Number(totalMonthlyCommitment),
    totalRemainingDebtMinorUnits: Number(totalRemainingDebt),
    activePlansCount: activePlans.length,
    settledPlansCount: plans.length - activePlans.length,
    projection,
    creditCardAccounts,
    categories,
  };
}
