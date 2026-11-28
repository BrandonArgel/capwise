import { and, asc, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import type {
  BudgetCategoryOverviewDto,
  DashboardOverviewDto,
  DashboardTransactionDto,
  FixedExpenseDto,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import {
  computeCategoryBudgetMetrics,
  computeDashboardKpis,
  getCategoryColor,
} from "@/features/budget-periods/utils/budget-math";
import { computeCurrentPeriodInstallmentMinorUnits } from "@/features/installments/lib/installment-math";
import { ACCENT_COLORS_VALUES, isAccentColor } from "@/shared/config/colors";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import {
  budgetCategories,
  budgetPeriodAllocations,
  budgetPeriods,
} from "@/shared/db/schema/budgets";
import { fixedExpenses } from "@/shared/db/schema/fixed-expenses";
import { installmentPlans } from "@/shared/db/schema/installments";
import { transactions } from "@/shared/db/schema/transactions";
import { DEFAULT_COUNTRY_CODE } from "@/shared/i18n/countries";
import type { CurrencyCode } from "@/shared/i18n/currencies";

const FALLBACK_CURRENCY: CurrencyCode =
  DEFAULT_COUNTRY_CODE === "US" ? "USD" : "USD";

function resolveCurrencyCode(rawCode: string): CurrencyCode {
  return isSupportedAccountCurrencyCode(rawCode) ? rawCode : FALLBACK_CURRENCY;
}

export async function getDashboardOverview(
  userId: string,
): Promise<DashboardOverviewDto> {
  const [activePeriod] = await db
    .select()
    .from(budgetPeriods)
    .where(
      and(eq(budgetPeriods.userId, userId), eq(budgetPeriods.status, "active")),
    )
    .limit(1);

  if (!activePeriod) {
    return {
      period: null,
      kpis: computeDashboardKpis(0, [], 0, 0),
      categories: [],
      recentTransactions: [],
    };
  }

  const [
    allocations,
    activeFixedExpenses,
    periodTransactions,
    activeInstallments,
  ] = await Promise.all([
    db
      .select({
        categoryId: budgetPeriodAllocations.categoryId,
        categoryName: budgetPeriodAllocations.categoryNameSnapshot,
        categoryRole: budgetPeriodAllocations.categoryRoleSnapshot,
        percentageBps: budgetPeriodAllocations.percentageBps,
        allocatedAmount: budgetPeriodAllocations.allocatedAmount,
        categoryColor: budgetCategories.color,
      })
      .from(budgetPeriodAllocations)
      .leftJoin(
        budgetCategories,
        eq(budgetPeriodAllocations.categoryId, budgetCategories.id),
      )
      .where(eq(budgetPeriodAllocations.budgetPeriodId, activePeriod.id))
      .orderBy(
        desc(budgetPeriodAllocations.percentageBps),
        asc(budgetPeriodAllocations.categoryNameSnapshot),
      ),
    db
      .select()
      .from(fixedExpenses)
      .where(
        and(eq(fixedExpenses.userId, userId), eq(fixedExpenses.isActive, true)),
      )
      .orderBy(
        sql`${fixedExpenses.dueDay} ASC NULLS LAST`,
        asc(fixedExpenses.createdAt),
      ),
    db
      .select({
        id: transactions.id,
        categoryId: transactions.categoryId,
        categoryName: budgetCategories.name,
        accountId: transactions.accountId,
        accountName: accounts.name,
        fixedExpenseId: transactions.fixedExpenseId,
        signedAmount: transactions.signedAmount,
        baseSignedAmount: transactions.baseSignedAmount,
        currencyCode: transactions.currencyCode,
        occurredOn: transactions.occurredOn,
        note: transactions.note,
      })
      .from(transactions)
      .innerJoin(accounts, eq(transactions.accountId, accounts.id))
      .leftJoin(
        budgetCategories,
        eq(transactions.categoryId, budgetCategories.id),
      )
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.type, "expense"),
          eq(transactions.status, "active"),
          isNull(transactions.sinkingFundId),
          gte(transactions.occurredOn, activePeriod.startDate),
          lte(transactions.occurredOn, activePeriod.endDate),
        ),
      )
      .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt)),
    db
      .select({
        categoryId: installmentPlans.categoryId,
        totalAmount: installmentPlans.totalAmount,
        totalInstallments: installmentPlans.totalInstallments,
        paidInstallments: installmentPlans.paidInstallments,
        status: installmentPlans.status,
      })
      .from(installmentPlans)
      .where(
        and(
          eq(installmentPlans.userId, userId),
          eq(installmentPlans.status, "active"),
          eq(installmentPlans.currencyCode, activePeriod.currencyCode),
        ),
      ),
  ]);

  const paidFixedExpenseIds = new Set<string>();
  const spentByCategory = new Map<string, bigint>();
  let totalSpentAll = BigInt(0);

  for (const tx of periodTransactions) {
    if (tx.fixedExpenseId) {
      paidFixedExpenseIds.add(tx.fixedExpenseId);
    }

    const baseSpent =
      tx.baseSignedAmount < 0 ? -BigInt(tx.baseSignedAmount) : BigInt(0);
    totalSpentAll += baseSpent;

    if (tx.categoryId) {
      const current = spentByCategory.get(tx.categoryId) ?? BigInt(0);
      spentByCategory.set(tx.categoryId, current + baseSpent);
    }
  }

  const fixedByCategory = new Map<string, FixedExpenseDto[]>();
  const pendingFixedByCategory = new Map<string, bigint>();

  for (const expense of activeFixedExpenses) {
    const isPaidInCurrentPeriod = paidFixedExpenseIds.has(expense.id);

    const dto: FixedExpenseDto = {
      id: expense.id,
      categoryId: expense.categoryId,
      name: expense.name,
      amountMinorUnits: expense.amountMinorUnits,
      dueDay: expense.dueDay,
      isActive: expense.isActive,
      isPaidInCurrentPeriod,
      createdAt: expense.createdAt.toISOString(),
      updatedAt: expense.updatedAt.toISOString(),
    };

    const existingList = fixedByCategory.get(expense.categoryId);
    if (existingList) {
      existingList.push(dto);
    } else {
      fixedByCategory.set(expense.categoryId, [dto]);
    }

    if (!isPaidInCurrentPeriod) {
      const currentPending =
        pendingFixedByCategory.get(expense.categoryId) ?? BigInt(0);
      pendingFixedByCategory.set(
        expense.categoryId,
        currentPending + BigInt(expense.amountMinorUnits),
      );
    }
  }

  const activeInstallmentsByCategory = new Map<string, bigint>();
  let totalActiveInstallmentsAll = BigInt(0);

  for (const plan of activeInstallments) {
    const monthlyCommitment = computeCurrentPeriodInstallmentMinorUnits(
      plan.totalAmount,
      plan.totalInstallments,
      plan.paidInstallments,
      plan.status,
    );
    if (monthlyCommitment <= 0) {
      continue;
    }

    const amountBigInt = BigInt(monthlyCommitment);
    totalActiveInstallmentsAll += amountBigInt;

    if (plan.categoryId) {
      const current =
        activeInstallmentsByCategory.get(plan.categoryId) ?? BigInt(0);
      activeInstallmentsByCategory.set(plan.categoryId, current + amountBigInt);
    }
  }

  const usedColors = new Set<string>();
  const categories: BudgetCategoryOverviewDto[] = allocations.map(
    (allocation, index) => {
      const spentMinorUnits = Number(
        spentByCategory.get(allocation.categoryId) ?? BigInt(0),
      );
      const pendingFixedMinorUnits = Number(
        pendingFixedByCategory.get(allocation.categoryId) ?? BigInt(0),
      );
      const activeInstallmentsMinorUnits = Number(
        activeInstallmentsByCategory.get(allocation.categoryId) ?? BigInt(0),
      );

      const metrics = computeCategoryBudgetMetrics({
        allocatedMinorUnits: allocation.allocatedAmount,
        spentMinorUnits,
        pendingFixedMinorUnits,
        activeInstallmentsMinorUnits,
      });

      return {
        categoryId: allocation.categoryId,
        name: allocation.categoryName,
        role: allocation.categoryRole,
        percentageBps: allocation.percentageBps,
        allocatedMinorUnits: allocation.allocatedAmount,
        spentMinorUnits,
        pendingFixedMinorUnits,
        activeInstallmentsMinorUnits,
        committedMinorUnits: metrics.committedMinorUnits,
        availableMinorUnits: metrics.availableMinorUnits,
        utilizationPercent: metrics.utilizationPercent,
        progressRatioBps: metrics.progressRatioBps,
        color: isAccentColor(allocation.categoryColor)
          ? ACCENT_COLORS_VALUES[allocation.categoryColor]
          : getCategoryColor(allocation.categoryRole, index, usedColors),
        fixedExpenses: fixedByCategory.get(allocation.categoryId) ?? [],
      };
    },
  );

  const recentTransactions: DashboardTransactionDto[] = periodTransactions
    .slice(0, 25)
    .map((tx) => ({
      id: tx.id,
      categoryId: tx.categoryId,
      categoryName: tx.categoryName,
      accountId: tx.accountId,
      accountName: tx.accountName,
      fixedExpenseId: tx.fixedExpenseId,
      amountMinorUnits:
        tx.signedAmount < 0
          ? Number(-BigInt(tx.signedAmount))
          : Number(BigInt(tx.signedAmount)),
      currencyCode: resolveCurrencyCode(tx.currencyCode),
      occurredOn: tx.occurredOn,
      note: tx.note,
    }));

  const kpis = computeDashboardKpis(
    activePeriod.incomeSnapshot,
    categories,
    Number(totalSpentAll),
    Number(totalActiveInstallmentsAll),
  );

  return {
    period: {
      id: activePeriod.id,
      startDate: activePeriod.startDate,
      endDate: activePeriod.endDate,
      currencyCode: resolveCurrencyCode(activePeriod.currencyCode),
      incomeMinorUnits: activePeriod.incomeSnapshot,
    },
    kpis,
    categories,
    recentTransactions,
  };
}
