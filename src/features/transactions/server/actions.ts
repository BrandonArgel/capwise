"use server";

import { revalidatePath } from "next/cache";
import {
  type CreatedExpenseDto,
  type CreateExpenseInput,
  createExpenseSchema,
  deleteExpenseSchema,
  type ExpenseDomainErrorCode,
} from "@/features/transactions/schemas/expense-schema";
import {
  type CreatedTransferDto,
  type CreateTransferInput,
  createTransferSchema,
  deleteTransferSchema,
  type TransferDomainErrorCode,
} from "@/features/transactions/schemas/transfer-schema";
import { createExpense } from "@/features/transactions/server/use-cases/create-expense";
import { createTransfer } from "@/features/transactions/server/use-cases/create-transfer";
import { deleteExpense } from "@/features/transactions/server/use-cases/delete-expense";
import { deleteTransfer } from "@/features/transactions/server/use-cases/delete-transfer";
import { getSession } from "@/shared/auth/session";

export type ExpenseActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR"
  | ExpenseDomainErrorCode;

type ExpenseActionResult<T = CreatedExpenseDto> =
  | { ok: true; data: T }
  | { ok: false; errorCode: ExpenseActionErrorCode };

export type TransferActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR"
  | TransferDomainErrorCode;

type TransferActionResult<T = CreatedTransferDto> =
  | { ok: true; data: T }
  | { ok: false; errorCode: TransferActionErrorCode };

function revalidateFinanceRoutes() {
  revalidatePath("/[locale]/dashboard", "page");
  revalidatePath("/[locale]/accounts", "page");
  revalidatePath("/[locale]/installments", "page");
}

export async function createExpenseAction(
  rawInput: CreateExpenseInput,
): Promise<ExpenseActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = createExpenseSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await createExpense(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateFinanceRoutes();
    return { ok: true, data: result.expense };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function deleteExpenseAction(
  transactionId: string,
): Promise<ExpenseActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = deleteExpenseSchema.safeParse({ transactionId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await deleteExpense(
      session.user.id,
      parsed.data.transactionId,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateFinanceRoutes();
    return { ok: true, data: { id: result.id } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function createTransferAction(
  rawInput: CreateTransferInput,
): Promise<TransferActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = createTransferSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await createTransfer(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateFinanceRoutes();
    return { ok: true, data: result.transfer };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function deleteTransferAction(
  transactionId: string,
): Promise<TransferActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = deleteTransferSchema.safeParse({ transactionId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await deleteTransfer(
      session.user.id,
      parsed.data.transactionId,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateFinanceRoutes();
    return { ok: true, data: { id: result.id } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}
