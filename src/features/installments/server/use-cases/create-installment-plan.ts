import { and, eq, isNull } from "drizzle-orm";
import { computeRemainingAmountMinorUnits } from "@/features/installments/lib/installment-math";
import {
  type CreateInstallmentPlanInput,
  createInstallmentPlanSchema,
  type InstallmentDomainErrorCode,
} from "@/features/installments/schemas/installment-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { budgetCategories } from "@/shared/db/schema/budgets";
import { installmentPlans } from "@/shared/db/schema/installments";

type CreateInstallmentPlanResult =
  | { ok: true; id: string }
  | { ok: false; reason: InstallmentDomainErrorCode };

export async function createInstallmentPlan(
  userId: string,
  rawInput: CreateInstallmentPlanInput,
): Promise<CreateInstallmentPlanResult> {
  const input = createInstallmentPlanSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [[account], [category]] = await Promise.all([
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
      input.categoryId
        ? tx
            .select({ id: budgetCategories.id })
            .from(budgetCategories)
            .where(
              and(
                eq(budgetCategories.id, input.categoryId),
                eq(budgetCategories.userId, userId),
                isNull(budgetCategories.archivedAt),
              ),
            )
            .limit(1)
        : Promise.resolve([undefined]),
    ]);

    if (!account) {
      return { ok: false, reason: "ACCOUNT_NOT_FOUND" };
    }

    if (account.type !== "credit_card") {
      return { ok: false, reason: "NOT_CREDIT_CARD" };
    }

    if (input.categoryId && !category) {
      return { ok: false, reason: "CATEGORY_NOT_FOUND" };
    }

    const remainingAmount = computeRemainingAmountMinorUnits(
      input.totalAmountMinorUnits,
      input.totalInstallments,
      input.paidInstallments,
    );

    const nextBalance =
      BigInt(account.currentBalance) - BigInt(remainingAmount);

    if (BigInt(account.creditLimit ?? 0) + nextBalance < BigInt(0)) {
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

    const [created] = await tx
      .insert(installmentPlans)
      .values({
        userId,
        accountId: account.id,
        categoryId: category?.id ?? null,
        description: input.description,
        currencyCode: account.currencyCode,
        totalAmount: input.totalAmountMinorUnits,
        totalInstallments: input.totalInstallments,
        paidInstallments: input.paidInstallments,
        purchaseDate: input.purchaseDate,
        status: "active",
      })
      .returning({ id: installmentPlans.id });

    if (!created) {
      throw new Error("Failed to insert installment plan.");
    }

    return { ok: true, id: created.id };
  });
}
