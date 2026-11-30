import { eq, inArray, or } from "drizzle-orm";
import { db } from "@/shared/db";
import { accounts, sinkingFunds } from "@/shared/db/schema/accounts";
import {
  authAccounts,
  sessions,
  users,
  verifications,
} from "@/shared/db/schema/auth";
import {
  budgetCategories,
  budgetPeriodAllocations,
  budgetPeriods,
  budgetTemplateItems,
  budgetTemplates,
} from "@/shared/db/schema/budgets";
import { debts } from "@/shared/db/schema/debts";
import { fixedExpenses } from "@/shared/db/schema/fixed-expenses";
import { installmentPlans } from "@/shared/db/schema/installments";
import { quickExpenseTemplates } from "@/shared/db/schema/quick-templates";
import { sinkingFundEntries } from "@/shared/db/schema/sinking-fund-entries";
import { transactions } from "@/shared/db/schema/transactions";

export async function deleteUserAccount(
  userId: string,
): Promise<{ ok: true; userId: string } | { ok: false; reason: "NOT_FOUND" }> {
  return db.transaction(async (tx) => {
    const [existingUser] = await tx
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!existingUser) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    await tx
      .delete(sinkingFundEntries)
      .where(eq(sinkingFundEntries.userId, userId));

    // Break self-referential ON DELETE RESTRICT references before deleting transactions.
    await tx
      .update(transactions)
      .set({ settledByTransactionId: null, parentTransactionId: null })
      .where(eq(transactions.userId, userId));

    await tx.delete(transactions).where(eq(transactions.userId, userId));

    await tx
      .delete(quickExpenseTemplates)
      .where(eq(quickExpenseTemplates.userId, userId));

    await tx
      .delete(installmentPlans)
      .where(eq(installmentPlans.userId, userId));

    await tx.delete(fixedExpenses).where(eq(fixedExpenses.userId, userId));

    await tx.delete(sinkingFunds).where(eq(sinkingFunds.userId, userId));

    const userPeriodIds = tx
      .select({ id: budgetPeriods.id })
      .from(budgetPeriods)
      .where(eq(budgetPeriods.userId, userId));
    const userTemplateIds = tx
      .select({ id: budgetTemplates.id })
      .from(budgetTemplates)
      .where(eq(budgetTemplates.userId, userId));
    const userCategoryIds = tx
      .select({ id: budgetCategories.id })
      .from(budgetCategories)
      .where(eq(budgetCategories.userId, userId));

    await tx
      .delete(budgetPeriodAllocations)
      .where(
        or(
          inArray(budgetPeriodAllocations.budgetPeriodId, userPeriodIds),
          inArray(budgetPeriodAllocations.categoryId, userCategoryIds),
        ),
      );

    await tx
      .delete(budgetTemplateItems)
      .where(
        or(
          inArray(budgetTemplateItems.templateId, userTemplateIds),
          inArray(budgetTemplateItems.categoryId, userCategoryIds),
        ),
      );

    await tx.delete(budgetPeriods).where(eq(budgetPeriods.userId, userId));
    await tx.delete(budgetTemplates).where(eq(budgetTemplates.userId, userId));
    await tx
      .delete(budgetCategories)
      .where(eq(budgetCategories.userId, userId));

    await tx.delete(debts).where(eq(debts.userId, userId));
    await tx.delete(accounts).where(eq(accounts.userId, userId));
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.delete(authAccounts).where(eq(authAccounts.userId, userId));
    await tx
      .delete(verifications)
      .where(eq(verifications.identifier, existingUser.email));

    const [deletedUser] = await tx
      .delete(users)
      .where(eq(users.id, userId))
      .returning({ id: users.id });

    if (!deletedUser) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return { ok: true, userId: deletedUser.id };
  });
}
