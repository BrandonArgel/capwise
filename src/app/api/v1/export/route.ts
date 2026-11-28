import { asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getTodayUtcIsoDate } from "@/features/transactions/schemas/expense-schema";
import { auth } from "@/shared/auth/auth";
import { db } from "@/shared/db";
import { accounts, sinkingFunds } from "@/shared/db/schema/accounts";
import { users } from "@/shared/db/schema/auth";
import {
  budgetCategories,
  budgetPeriodAllocations,
  budgetPeriods,
} from "@/shared/db/schema/budgets";
import { fixedExpenses } from "@/shared/db/schema/fixed-expenses";
import { installmentPlans } from "@/shared/db/schema/installments";
import { sinkingFundEntries } from "@/shared/db/schema/sinking-fund-entries";
import { transactions } from "@/shared/db/schema/transactions";

export async function GET(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED" } },
      { status: 401 },
    );
  }

  const userId = session.user.id;

  try {
    const [
      [profile],
      userAccounts,
      userCategories,
      userBudgetPeriods,
      userAllocations,
      userFixedExpenses,
      userTransactions,
      userInstallmentPlans,
      userSinkingFunds,
      userSinkingFundEntries,
    ] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          emailVerified: users.emailVerified,
          locale: users.locale,
          baseCurrency: users.baseCurrency,
          budgetCycleStartDay: users.budgetCycleStartDay,
          theme: users.theme,
          createdAt: users.createdAt,
          updatedAt: users.updatedAt,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
      db
        .select()
        .from(accounts)
        .where(eq(accounts.userId, userId))
        .orderBy(asc(accounts.createdAt)),
      db
        .select()
        .from(budgetCategories)
        .where(eq(budgetCategories.userId, userId))
        .orderBy(asc(budgetCategories.createdAt)),
      db
        .select()
        .from(budgetPeriods)
        .where(eq(budgetPeriods.userId, userId))
        .orderBy(desc(budgetPeriods.startDate)),
      db
        .select({
          id: budgetPeriodAllocations.id,
          budgetPeriodId: budgetPeriodAllocations.budgetPeriodId,
          categoryId: budgetPeriodAllocations.categoryId,
          categoryNameSnapshot: budgetPeriodAllocations.categoryNameSnapshot,
          categoryRoleSnapshot: budgetPeriodAllocations.categoryRoleSnapshot,
          percentageBps: budgetPeriodAllocations.percentageBps,
          allocatedAmount: budgetPeriodAllocations.allocatedAmount,
        })
        .from(budgetPeriodAllocations)
        .innerJoin(
          budgetPeriods,
          eq(budgetPeriodAllocations.budgetPeriodId, budgetPeriods.id),
        )
        .where(eq(budgetPeriods.userId, userId)),
      db
        .select()
        .from(fixedExpenses)
        .where(eq(fixedExpenses.userId, userId))
        .orderBy(asc(fixedExpenses.createdAt)),
      db
        .select()
        .from(transactions)
        .where(eq(transactions.userId, userId))
        .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt)),
      db
        .select()
        .from(installmentPlans)
        .where(eq(installmentPlans.userId, userId))
        .orderBy(desc(installmentPlans.createdAt)),
      db
        .select()
        .from(sinkingFunds)
        .where(eq(sinkingFunds.userId, userId))
        .orderBy(asc(sinkingFunds.createdAt)),
      db
        .select()
        .from(sinkingFundEntries)
        .where(eq(sinkingFundEntries.userId, userId))
        .orderBy(
          desc(sinkingFundEntries.occurredOn),
          desc(sinkingFundEntries.createdAt),
        ),
    ]);

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      profile: profile ?? null,
      accounts: userAccounts,
      budgetCategories: userCategories,
      budgetPeriods: userBudgetPeriods,
      budgetPeriodAllocations: userAllocations,
      fixedExpenses: userFixedExpenses,
      transactions: userTransactions,
      installmentPlans: userInstallmentPlans,
      sinkingFunds: userSinkingFunds,
      sinkingFundEntries: userSinkingFundEntries,
    };

    const jsonBody = JSON.stringify(
      exportPayload,
      (_key, value: unknown) =>
        typeof value === "bigint" ? value.toString() : value,
      2,
    );

    const filename = `capwise-export-${getTodayUtcIsoDate()}.json`;

    return new NextResponse(jsonBody, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
