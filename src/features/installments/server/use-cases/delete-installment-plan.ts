import { and, eq } from "drizzle-orm";
import { computeRemainingAmountMinorUnits } from "@/features/installments/lib/installment-math";
import type { InstallmentDomainErrorCode } from "@/features/installments/schemas/installment-schema";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";
import { installmentPlans } from "@/shared/db/schema/installments";

type DeleteInstallmentPlanResult =
  | { ok: true; id: string }
  | { ok: false; reason: InstallmentDomainErrorCode };

class InstallmentDeleteConflictError extends Error {}

export async function deleteInstallmentPlan(
  userId: string,
  planId: string,
): Promise<DeleteInstallmentPlanResult> {
  try {
    return await db.transaction(async (tx) => {
      const [plan] = await tx
        .select()
        .from(installmentPlans)
        .where(
          and(
            eq(installmentPlans.id, planId),
            eq(installmentPlans.userId, userId),
          ),
        )
        .limit(1);

      if (!plan) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      const remainingAmount =
        plan.status === "active"
          ? computeRemainingAmountMinorUnits(
              plan.totalAmount,
              plan.totalInstallments,
              plan.paidInstallments,
            )
          : 0;

      const [deleted] = await tx
        .delete(installmentPlans)
        .where(
          and(
            eq(installmentPlans.id, plan.id),
            eq(installmentPlans.userId, userId),
            eq(installmentPlans.status, plan.status),
            eq(installmentPlans.paidInstallments, plan.paidInstallments),
          ),
        )
        .returning({ id: installmentPlans.id });

      if (!deleted) {
        return { ok: false, reason: "CONFLICT" };
      }

      if (remainingAmount > 0) {
        const [account] = await tx
          .select({
            id: accounts.id,
            currentBalance: accounts.currentBalance,
          })
          .from(accounts)
          .where(
            and(eq(accounts.id, plan.accountId), eq(accounts.userId, userId)),
          )
          .limit(1);

        if (account) {
          const candidateBalance =
            BigInt(account.currentBalance) + BigInt(remainingAmount);
          const nextBalance =
            candidateBalance > BigInt(0) ? BigInt(0) : candidateBalance;

          const [updatedAccount] = await tx
            .update(accounts)
            .set({ currentBalance: Number(nextBalance) })
            .where(
              and(
                eq(accounts.id, account.id),
                eq(accounts.userId, userId),
                eq(accounts.currentBalance, account.currentBalance),
              ),
            )
            .returning({ id: accounts.id });

          if (!updatedAccount) {
            throw new InstallmentDeleteConflictError();
          }
        }
      }

      return { ok: true, id: deleted.id };
    });
  } catch (error) {
    if (error instanceof InstallmentDeleteConflictError) {
      return { ok: false, reason: "CONFLICT" };
    }
    throw error;
  }
}
