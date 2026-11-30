import { and, asc, desc, eq, isNull, lt } from "drizzle-orm";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import type {
  CreditCardDebtDto,
  DebtsOverviewDto,
  StandaloneDebtDto,
} from "@/features/debts/schemas/debt-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { users } from "@/shared/db/schema/auth";
import {
  budgetPeriodAllocations,
  budgetPeriods,
} from "@/shared/db/schema/budgets";
import { debts } from "@/shared/db/schema/debts";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import type { CurrencyCode } from "@/shared/i18n/currencies";

const DEBT_CATEGORY_PATTERN = /(debt|deuda|préstamo|prestamo|ديون|دين|قرض)/i;

function resolveCurrencyCode(raw: string | null | undefined): CurrencyCode {
  return isSupportedAccountCurrencyCode(raw) ? raw : DEFAULT_CURRENCY_CODE;
}

function computeCreditCardFallbackMinimumMinorUnits(
  balanceMinorUnits: bigint,
): number {
  if (balanceMinorUnits <= BigInt(0)) {
    return 1;
  }

  // Fallback minimum of 3% (half-up rounded) clamped to [1, balanceMinorUnits].
  const threePercent =
    (balanceMinorUnits * BigInt(3) + BigInt(50)) / BigInt(100);
  const atLeastOne = threePercent > BigInt(1) ? threePercent : BigInt(1);
  const clamped =
    atLeastOne > balanceMinorUnits ? balanceMinorUnits : atLeastOne;
  return Number(clamped);
}

export async function getDebtsOverview(
  userId: string,
  options?: { baseCurrency?: CurrencyCode },
): Promise<DebtsOverviewDto> {
  const [[owner], debtRows, cardRows, activePeriodRows] = await Promise.all([
    options?.baseCurrency
      ? Promise.resolve([{ baseCurrency: options.baseCurrency }])
      : db
          .select({ baseCurrency: users.baseCurrency })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1),
    db
      .select()
      .from(debts)
      .where(and(eq(debts.userId, userId), eq(debts.isActive, true)))
      .orderBy(desc(debts.createdAt), asc(debts.name)),
    db
      .select()
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          eq(accounts.type, "credit_card"),
          isNull(accounts.archivedAt),
          lt(accounts.currentBalance, 0),
        ),
      )
      .orderBy(asc(accounts.name)),
    db
      .select({
        id: budgetPeriods.id,
        currencyCode: budgetPeriods.currencyCode,
      })
      .from(budgetPeriods)
      .where(
        and(
          eq(budgetPeriods.userId, userId),
          eq(budgetPeriods.status, "active"),
        ),
      )
      .limit(1),
  ]);

  const baseCurrency = resolveCurrencyCode(owner?.baseCurrency);

  const standaloneDebts: StandaloneDebtDto[] = debtRows.map((row) => ({
    kind: "loan",
    id: row.id,
    name: row.name,
    lender: row.lender ?? null,
    currencyCode: resolveCurrencyCode(row.currencyCode),
    balanceMinorUnits: row.balanceMinorUnits,
    minimumPaymentMinorUnits: row.minimumPaymentMinorUnits,
    interestRateBps: row.interestRateBps,
    dueDay: row.dueDay ?? null,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  const creditCardDebts: CreditCardDebtDto[] = cardRows.map((row) => {
    const balanceBigInt = -BigInt(row.currentBalance);
    const hasConfiguredMinimumPayment =
      row.minimumPaymentMinorUnits !== null && row.minimumPaymentMinorUnits > 0;
    const minimumPaymentMinorUnits = hasConfiguredMinimumPayment
      ? (row.minimumPaymentMinorUnits ?? 1)
      : computeCreditCardFallbackMinimumMinorUnits(balanceBigInt);

    return {
      kind: "credit_card",
      id: row.id,
      name: row.name,
      currencyCode: resolveCurrencyCode(row.currencyCode),
      balanceMinorUnits: Number(balanceBigInt),
      creditLimitMinorUnits: row.creditLimit ?? null,
      minimumPaymentMinorUnits,
      hasConfiguredMinimumPayment,
      interestRateBps: row.interestRateBps,
      dueDay: row.paymentDueDay ?? null,
    };
  });

  const activePeriod = activePeriodRows[0];
  let periodDebtAllocatedMinorUnits = BigInt(0);
  let activePeriodCurrency: CurrencyCode | null = null;

  if (activePeriod) {
    activePeriodCurrency = resolveCurrencyCode(activePeriod.currencyCode);
    const allocations = await db
      .select({
        categoryNameSnapshot: budgetPeriodAllocations.categoryNameSnapshot,
        allocatedAmount: budgetPeriodAllocations.allocatedAmount,
      })
      .from(budgetPeriodAllocations)
      .where(eq(budgetPeriodAllocations.budgetPeriodId, activePeriod.id));

    for (const allocation of allocations) {
      if (DEBT_CATEGORY_PATTERN.test(allocation.categoryNameSnapshot)) {
        periodDebtAllocatedMinorUnits += BigInt(allocation.allocatedAmount);
      }
    }
  }

  const minimumsByCurrency = new Map<CurrencyCode, bigint>();
  const currencyOrder: CurrencyCode[] = [];

  const registerDebt = (
    currencyCode: CurrencyCode,
    balanceMinorUnits: number,
    minimumPaymentMinorUnits: number,
  ) => {
    if (!minimumsByCurrency.has(currencyCode)) {
      minimumsByCurrency.set(currencyCode, BigInt(0));
      currencyOrder.push(currencyCode);
    }
    if (balanceMinorUnits > 0) {
      minimumsByCurrency.set(
        currencyCode,
        (minimumsByCurrency.get(currencyCode) ?? BigInt(0)) +
          BigInt(minimumPaymentMinorUnits),
      );
    }
  };

  for (const card of creditCardDebts) {
    registerDebt(
      card.currencyCode,
      card.balanceMinorUnits,
      card.minimumPaymentMinorUnits,
    );
  }

  for (const debt of standaloneDebts) {
    registerDebt(
      debt.currencyCode,
      debt.balanceMinorUnits,
      debt.minimumPaymentMinorUnits,
    );
  }

  // Prioritize the user's base currency first when listing currency filters.
  const currencies = [...currencyOrder].sort((a, b) => {
    if (a === baseCurrency && b !== baseCurrency) {
      return -1;
    }
    if (b === baseCurrency && a !== baseCurrency) {
      return 1;
    }
    return a.localeCompare(b);
  });

  const suggestedBudgetByCurrency: Partial<Record<CurrencyCode, number>> = {};
  for (const [currency, sumMinimums] of minimumsByCurrency.entries()) {
    let suggested = sumMinimums;
    if (
      activePeriodCurrency === currency &&
      periodDebtAllocatedMinorUnits > suggested
    ) {
      suggested = periodDebtAllocatedMinorUnits;
    }
    suggestedBudgetByCurrency[currency] = Number(suggested);
  }

  return {
    baseCurrency,
    standaloneDebts,
    creditCardDebts,
    currencies,
    suggestedBudgetByCurrency,
  };
}
