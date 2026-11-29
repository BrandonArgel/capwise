import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { percentageUnitsToAmount } from "@/features/budget-periods/lib/budget-percentage-math";
import {
  type UpdatePeriodIncomeErrorCode,
  type UpdatePeriodIncomeInput,
  type UpdatePeriodIncomeSummary,
  updatePeriodIncomeSchema,
} from "@/features/budget-periods/schemas/period-income-schema";
import {
  clampIsoDateToRange,
  getTodayUtcIsoDate,
} from "@/features/transactions/schemas/expense-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { users } from "@/shared/db/schema/auth";
import {
  budgetPeriodAllocations,
  budgetPeriods,
} from "@/shared/db/schema/budgets";
import { transactions } from "@/shared/db/schema/transactions";
import { MAX_MONEY_MINOR_UNITS } from "@/shared/i18n/currencies";

const MAX_MONEY_BIGINT = BigInt(MAX_MONEY_MINOR_UNITS);

type UpdatePeriodIncomeResult =
  | { ok: true; summary: UpdatePeriodIncomeSummary }
  | { ok: false; reason: UpdatePeriodIncomeErrorCode };

export async function updatePeriodIncome(
  userId: string,
  rawInput: UpdatePeriodIncomeInput,
): Promise<UpdatePeriodIncomeResult> {
  const input = updatePeriodIncomeSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [[owner], [activePeriod]] = await Promise.all([
      tx
        .select({ baseCurrency: users.baseCurrency })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
      tx
        .select()
        .from(budgetPeriods)
        .where(
          and(
            eq(budgetPeriods.userId, userId),
            eq(budgetPeriods.status, "active"),
          ),
        )
        .limit(1),
    ]);

    if (!activePeriod) {
      return { ok: false, reason: "NO_ACTIVE_PERIOD" };
    }

    const nextIncomeBigInt =
      input.mode === "set"
        ? BigInt(input.amountMinorUnits)
        : BigInt(activePeriod.incomeSnapshot) + BigInt(input.amountMinorUnits);

    if (nextIncomeBigInt > MAX_MONEY_BIGINT) {
      return { ok: false, reason: "AMOUNT_TOO_LARGE" };
    }

    if (input.mode === "add" && input.accountId) {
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

      const baseCurrency = owner?.baseCurrency ?? activePeriod.currencyCode;
      if (
        account.currencyCode !== baseCurrency ||
        account.currencyCode !== activePeriod.currencyCode
      ) {
        return { ok: false, reason: "CURRENCY_MISMATCH" };
      }

      const nextAccountBalance =
        BigInt(account.currentBalance) + BigInt(input.amountMinorUnits);

      if (nextAccountBalance > MAX_MONEY_BIGINT) {
        return { ok: false, reason: "AMOUNT_TOO_LARGE" };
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

      const occurredOn = clampIsoDateToRange(
        getTodayUtcIsoDate(),
        activePeriod.startDate,
        activePeriod.endDate,
      );
      const trimmedNote = input.description?.trim() ?? "";

      await tx.insert(transactions).values({
        userId,
        accountId: account.id,
        categoryId: null,
        fixedExpenseId: null,
        type: "income",
        kind: "standard",
        status: "active",
        signedAmount: input.amountMinorUnits,
        currencyCode: account.currencyCode,
        baseSignedAmount: input.amountMinorUnits,
        baseCurrencyCode: activePeriod.currencyCode,
        exchangeRateMicros: null,
        occurredOn,
        note: trimmedNote.length > 0 ? trimmedNote : null,
      });
    }

    const nextIncomeNumber = Number(nextIncomeBigInt);

    await tx
      .update(budgetPeriods)
      .set({ incomeSnapshot: nextIncomeNumber })
      .where(eq(budgetPeriods.id, activePeriod.id));

    const allocations = await tx
      .select({
        id: budgetPeriodAllocations.id,
        percentageBps: budgetPeriodAllocations.percentageBps,
      })
      .from(budgetPeriodAllocations)
      .where(eq(budgetPeriodAllocations.budgetPeriodId, activePeriod.id))
      .orderBy(
        desc(budgetPeriodAllocations.percentageBps),
        asc(budgetPeriodAllocations.categoryNameSnapshot),
        asc(budgetPeriodAllocations.id),
      );

    let allocatedSum = BigInt(0);
    for (let index = 0; index < allocations.length; index += 1) {
      const allocation = allocations[index];
      if (!allocation) {
        continue;
      }

      const isLast = index === allocations.length - 1;
      const remaining = nextIncomeBigInt - allocatedSum;
      const rounded = isLast
        ? remaining
        : percentageUnitsToAmount(allocation.percentageBps, nextIncomeBigInt);
      const recalculatedAmount = rounded > remaining ? remaining : rounded;
      allocatedSum += recalculatedAmount;

      await tx
        .update(budgetPeriodAllocations)
        .set({ allocatedAmount: Number(recalculatedAmount) })
        .where(eq(budgetPeriodAllocations.id, allocation.id));
    }

    return {
      ok: true,
      summary: {
        periodId: activePeriod.id,
        incomeMinorUnits: nextIncomeNumber,
        allocationCount: allocations.length,
      },
    };
  });
}
