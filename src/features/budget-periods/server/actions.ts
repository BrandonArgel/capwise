"use server";

import { revalidatePath } from "next/cache";
import {
  type BudgetEditorItemDto,
  type UpdateBudgetTemplateErrorCode,
  type UpdateBudgetTemplateInput,
  updateBudgetTemplateSchema,
} from "@/features/budget-periods/schemas/budget-template-schema";
import {
  type CreateFixedExpenseInput,
  createFixedExpenseSchema,
  deleteFixedExpenseSchema,
  type FixedExpenseDto,
  type UpdateFixedExpenseInput,
  updateFixedExpenseSchema,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import {
  type UpdatePeriodIncomeErrorCode,
  type UpdatePeriodIncomeInput,
  type UpdatePeriodIncomeSummary,
  updatePeriodIncomeSchema,
} from "@/features/budget-periods/schemas/period-income-schema";
import { createFixedExpense } from "@/features/budget-periods/server/use-cases/create-fixed-expense";
import { deleteFixedExpense } from "@/features/budget-periods/server/use-cases/delete-fixed-expense";
import { updateBudgetTemplate } from "@/features/budget-periods/server/use-cases/update-budget-template";
import { updateFixedExpense } from "@/features/budget-periods/server/use-cases/update-fixed-expense";
import { updatePeriodIncome } from "@/features/budget-periods/server/use-cases/update-period-income";
import { getSession } from "@/shared/auth/session";

type FixedExpenseActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "CATEGORY_NOT_FOUND"
  | "NOT_FOUND"
  | "INTERNAL_ERROR";

type FixedExpenseActionResult<T = FixedExpenseDto> =
  | { ok: true; data: T }
  | { ok: false; errorCode: FixedExpenseActionErrorCode };

function revalidateDashboard() {
  revalidatePath("/[locale]/dashboard", "page");
}

export async function createFixedExpenseAction(
  rawInput: CreateFixedExpenseInput,
): Promise<FixedExpenseActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = createFixedExpenseSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await createFixedExpense(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateDashboard();
    return { ok: true, data: result.fixedExpense };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function updateFixedExpenseAction(
  fixedExpenseId: string,
  rawInput: UpdateFixedExpenseInput,
): Promise<FixedExpenseActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = deleteFixedExpenseSchema.safeParse({ fixedExpenseId });
  const parsed = updateFixedExpenseSchema.safeParse(rawInput);
  if (!idCheck.success || !parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updateFixedExpense(
      session.user.id,
      idCheck.data.fixedExpenseId,
      parsed.data,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateDashboard();
    return { ok: true, data: result.fixedExpense };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function deleteFixedExpenseAction(
  fixedExpenseId: string,
): Promise<FixedExpenseActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = deleteFixedExpenseSchema.safeParse({ fixedExpenseId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await deleteFixedExpense(
      session.user.id,
      parsed.data.fixedExpenseId,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateDashboard();
    return { ok: true, data: { id: result.id } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export type PeriodIncomeActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR"
  | UpdatePeriodIncomeErrorCode;

type PeriodIncomeActionResult =
  | { ok: true; data: UpdatePeriodIncomeSummary }
  | { ok: false; errorCode: PeriodIncomeActionErrorCode };

export async function updatePeriodIncomeAction(
  rawInput: UpdatePeriodIncomeInput,
): Promise<PeriodIncomeActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = updatePeriodIncomeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updatePeriodIncome(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidatePath("/[locale]/dashboard", "page");
    revalidatePath("/[locale]/accounts", "page");
    return { ok: true, data: result.summary };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

type UpdateBudgetTemplateActionErrorCode =
  | "UNAUTHORIZED"
  | "INTERNAL_ERROR"
  | UpdateBudgetTemplateErrorCode;

type UpdateBudgetTemplateActionResult =
  | {
      ok: true;
      data: { templateId: string; items: BudgetEditorItemDto[] };
    }
  | { ok: false; errorCode: UpdateBudgetTemplateActionErrorCode };

export async function updateBudgetTemplateAction(
  rawInput: UpdateBudgetTemplateInput,
): Promise<UpdateBudgetTemplateActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = updateBudgetTemplateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updateBudgetTemplate(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidatePath("/[locale]/budgets", "page");
    revalidatePath("/[locale]/dashboard", "page");
    return {
      ok: true,
      data: { templateId: result.templateId, items: result.items },
    };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}
