"use server";

import { revalidatePath } from "next/cache";
import {
  type CreateInstallmentPlanInput,
  createInstallmentPlanSchema,
  type InstallmentDomainErrorCode,
  installmentPlanIdSchema,
} from "@/features/installments/schemas/installment-schema";
import { advanceInstallment } from "@/features/installments/server/use-cases/advance-installment";
import { createInstallmentPlan } from "@/features/installments/server/use-cases/create-installment-plan";
import { deleteInstallmentPlan } from "@/features/installments/server/use-cases/delete-installment-plan";
import { settleInstallmentPlan } from "@/features/installments/server/use-cases/settle-installment-plan";
import { getSession } from "@/shared/auth/session";

type InstallmentActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR"
  | InstallmentDomainErrorCode;

type InstallmentActionResult<T = { id: string }> =
  | { ok: true; data: T }
  | { ok: false; errorCode: InstallmentActionErrorCode };

function revalidateInstallmentRoutes() {
  revalidatePath("/[locale]/installments", "page");
  revalidatePath("/[locale]/dashboard", "page");
  revalidatePath("/[locale]/accounts", "page");
}

export async function createInstallmentPlanAction(
  rawInput: CreateInstallmentPlanInput,
): Promise<InstallmentActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = createInstallmentPlanSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await createInstallmentPlan(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateInstallmentRoutes();
    return { ok: true, data: { id: result.id } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function advanceInstallmentAction(planId: string): Promise<
  InstallmentActionResult<{
    id: string;
    paidInstallments: number;
    status: "active" | "settled";
  }>
> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = installmentPlanIdSchema.safeParse({ id: planId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await advanceInstallment(session.user.id, parsed.data.id);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateInstallmentRoutes();
    return {
      ok: true,
      data: {
        id: result.id,
        paidInstallments: result.paidInstallments,
        status: result.status,
      },
    };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function settleInstallmentPlanAction(planId: string): Promise<
  InstallmentActionResult<{
    id: string;
    paidInstallments: number;
    status: "settled";
  }>
> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = installmentPlanIdSchema.safeParse({ id: planId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await settleInstallmentPlan(session.user.id, parsed.data.id);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateInstallmentRoutes();
    return {
      ok: true,
      data: {
        id: result.id,
        paidInstallments: result.paidInstallments,
        status: result.status,
      },
    };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function deleteInstallmentPlanAction(
  planId: string,
): Promise<InstallmentActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = installmentPlanIdSchema.safeParse({ id: planId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await deleteInstallmentPlan(session.user.id, parsed.data.id);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateInstallmentRoutes();
    return { ok: true, data: { id: result.id } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}
