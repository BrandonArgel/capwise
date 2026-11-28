import { and, eq, gte, isNull, lte } from "drizzle-orm";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import {
  type CreatedExpenseDto,
  type CreateExpenseInput,
  createExpenseSchema,
  type ExpenseDomainErrorCode,
} from "@/features/transactions/schemas/expense-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { users } from "@/shared/db/schema/auth";
import { budgetCategories, budgetPeriods } from "@/shared/db/schema/budgets";
import { fixedExpenses } from "@/shared/db/schema/fixed-expenses";
import { transactions } from "@/shared/db/schema/transactions";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

type CreateExpenseResult =
  | { ok: true; expense: CreatedExpenseDto }
  | { ok: false; reason: ExpenseDomainErrorCode };

export async function createExpense(
  userId: string,
  rawInput: CreateExpenseInput,
): Promise<CreateExpenseResult> {
  const input = createExpenseSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [[owner], [activePeriod], [account], [category]] = await Promise.all([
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
      tx
        .select()
        .from(accounts)
        .where(
          and(
            eq(accounts.id, input.accountId),
            eq(accounts.userId, userId),
            isNull(accounts.archivedAt),
          ),
        )
        .limit(1),
      tx
        .select({ id: budgetCategories.id })
        .from(budgetCategories)
        .where(
          and(
            eq(budgetCategories.id, input.categoryId),
            eq(budgetCategories.userId, userId),
            isNull(budgetCategories.archivedAt),
          ),
        )
        .limit(1),
    ]);

    if (!activePeriod) {
      return { ok: false, reason: "NO_ACTIVE_PERIOD" };
    }

    if (!account) {
      return { ok: false, reason: "ACCOUNT_NOT_FOUND" };
    }

    if (!category) {
      return { ok: false, reason: "CATEGORY_NOT_FOUND" };
    }

    if (
      input.occurredAt < activePeriod.startDate ||
      input.occurredAt > activePeriod.endDate
    ) {
      return { ok: false, reason: "OUTSIDE_ACTIVE_PERIOD" };
    }

    const baseCurrency = owner?.baseCurrency ?? activePeriod.currencyCode;
    if (
      account.currencyCode !== baseCurrency ||
      account.currencyCode !== activePeriod.currencyCode
    ) {
      return { ok: false, reason: "CURRENCY_MISMATCH" };
    }

    if (input.fixedExpenseId) {
      const [fixedExpense] = await tx
        .select({ id: fixedExpenses.id })
        .from(fixedExpenses)
        .where(
          and(
            eq(fixedExpenses.id, input.fixedExpenseId),
            eq(fixedExpenses.userId, userId),
            eq(fixedExpenses.isActive, true),
          ),
        )
        .limit(1);

      if (!fixedExpense) {
        return { ok: false, reason: "FIXED_EXPENSE_NOT_FOUND" };
      }

      const [existingPayment] = await tx
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, userId),
            eq(transactions.fixedExpenseId, input.fixedExpenseId),
            eq(transactions.status, "active"),
            gte(transactions.occurredOn, activePeriod.startDate),
            lte(transactions.occurredOn, activePeriod.endDate),
          ),
        )
        .limit(1);

      if (existingPayment) {
        return { ok: false, reason: "FIXED_EXPENSE_ALREADY_PAID" };
      }
    }

    const nextBalance =
      BigInt(account.currentBalance) - BigInt(input.amountMinorUnits);

    if (
      (account.type === "cash" || account.type === "debit") &&
      nextBalance < BigInt(0)
    ) {
      return { ok: false, reason: "INSUFFICIENT_FUNDS" };
    }

    if (
      account.type === "credit_card" &&
      BigInt(account.creditLimit ?? 0) + nextBalance < BigInt(0)
    ) {
      return { ok: false, reason: "CREDIT_LIMIT_EXCEEDED" };
    }

    const [updatedAccount] = await tx
      .update(accounts)
      .set({ currentBalance: Number(nextBalance) })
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

    const signedAmount = -input.amountMinorUnits;
    const [created] = await tx
      .insert(transactions)
      .values({
        userId,
        accountId: account.id,
        categoryId: category.id,
        fixedExpenseId: input.fixedExpenseId ?? null,
        type: "expense",
        kind: "standard",
        status: "active",
        signedAmount,
        currencyCode: account.currencyCode,
        baseSignedAmount: signedAmount,
        baseCurrencyCode: activePeriod.currencyCode,
        exchangeRateMicros: null,
        occurredOn: input.occurredAt,
        note: input.description,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to insert expense transaction.");
    }

    const currencyCode = isSupportedAccountCurrencyCode(created.currencyCode)
      ? created.currencyCode
      : DEFAULT_CURRENCY_CODE;

    return {
      ok: true,
      expense: {
        id: created.id,
        accountId: created.accountId,
        categoryId: created.categoryId,
        fixedExpenseId: created.fixedExpenseId,
        amountMinorUnits: input.amountMinorUnits,
        currencyCode,
        occurredOn: created.occurredOn,
        description: created.note,
      },
    };
  });
}
