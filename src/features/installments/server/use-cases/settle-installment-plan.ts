import { and, eq } from "drizzle-orm";
import type { InstallmentDomainErrorCode } from "@/features/installments/schemas/installment-schema";
import { db } from "@/shared/db";
import { installmentPlans } from "@/shared/db/schema/installments";

type SettleInstallmentPlanResult =
  | {
      ok: true;
      id: string;
      paidInstallments: number;
      status: "settled";
    }
  | { ok: false; reason: InstallmentDomainErrorCode };

export async function settleInstallmentPlan(
  userId: string,
  planId: string,
): Promise<SettleInstallmentPlanResult> {
  return db.transaction(async (tx) => {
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

    if (
      plan.status === "settled" ||
      plan.paidInstallments >= plan.totalInstallments
    ) {
      return { ok: false, reason: "ALREADY_SETTLED" };
    }

    const [updated] = await tx
      .update(installmentPlans)
      .set({
        paidInstallments: plan.totalInstallments,
        status: "settled",
        settledAt: new Date(),
      })
      .where(
        and(
          eq(installmentPlans.id, plan.id),
          eq(installmentPlans.userId, userId),
          eq(installmentPlans.status, "active"),
          eq(installmentPlans.paidInstallments, plan.paidInstallments),
        ),
      )
      .returning({
        id: installmentPlans.id,
        paidInstallments: installmentPlans.paidInstallments,
      });

    if (!updated) {
      return { ok: false, reason: "CONFLICT" };
    }

    return {
      ok: true,
      id: updated.id,
      paidInstallments: updated.paidInstallments,
      status: "settled",
    };
  });
}
