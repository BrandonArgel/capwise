"use server";

import { revalidatePath } from "next/cache";
import {
  type CreateDebtInput,
  createDebtSchema,
  creditCardAccountIdSchema,
  type DebtDomainErrorCode,
  debtIdSchema,
  type RecordDebtPaymentInput,
  recordDebtPaymentSchema,
  type UpdateCreditCardDebtTermsInput,
  type UpdateDebtInput,
  updateCreditCardDebtTermsSchema,
  updateDebtSchema,
} from "@/features/debts/schemas/debt-schema";
import { createDebt } from "@/features/debts/server/use-cases/create-debt";
import { deleteDebt } from "@/features/debts/server/use-cases/delete-debt";
import { recordDebtPayment } from "@/features/debts/server/use-cases/record-debt-payment";
import { updateCreditCardDebtTerms } from "@/features/debts/server/use-cases/update-credit-card-debt-terms";
import { updateDebt } from "@/features/debts/server/use-cases/update-debt";
import { getSession } from "@/shared/auth/session";

export type DebtActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR"
  | DebtDomainErrorCode;

type DebtActionResult<T = { id: string; name: string }> =
  | { ok: true; data: T }
  | { ok: false; errorCode: DebtActionErrorCode };

function revalidateDebtRoutes() {
  revalidatePath("/[locale]/debts", "page");
}

export async function createDebtAction(
  rawInput: CreateDebtInput,
): Promise<DebtActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = createDebtSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await createDebt(session.user.id, parsed.data);
    revalidateDebtRoutes();
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function updateDebtAction(
  debtId: string,
  rawInput: UpdateDebtInput,
): Promise<DebtActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = debtIdSchema.safeParse({ debtId });
  const parsed = updateDebtSchema.safeParse(rawInput);
  if (!idCheck.success || !parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updateDebt(
      session.user.id,
      idCheck.data.debtId,
      parsed.data,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateDebtRoutes();
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function deleteDebtAction(
  debtId: string,
): Promise<DebtActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = debtIdSchema.safeParse({ debtId });
  if (!idCheck.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await deleteDebt(session.user.id, idCheck.data.debtId);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateDebtRoutes();
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function recordDebtPaymentAction(
  debtId: string,
  rawInput: RecordDebtPaymentInput,
): Promise<
  DebtActionResult<{
    id: string;
    name: string;
    previousBalanceMinorUnits: number;
    newBalanceMinorUnits: number;
  }>
> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = debtIdSchema.safeParse({ debtId });
  const parsed = recordDebtPaymentSchema.safeParse(rawInput);
  if (!idCheck.success || !parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await recordDebtPayment(
      session.user.id,
      idCheck.data.debtId,
      parsed.data,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateDebtRoutes();
    return {
      ok: true,
      data: {
        id: result.id,
        name: result.name,
        previousBalanceMinorUnits: result.previousBalanceMinorUnits,
        newBalanceMinorUnits: result.newBalanceMinorUnits,
      },
    };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function updateCreditCardDebtTermsAction(
  accountId: string,
  rawInput: UpdateCreditCardDebtTermsInput,
): Promise<DebtActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = creditCardAccountIdSchema.safeParse({ accountId });
  const parsed = updateCreditCardDebtTermsSchema.safeParse(rawInput);
  if (!idCheck.success || !parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updateCreditCardDebtTerms(
      session.user.id,
      idCheck.data.accountId,
      parsed.data,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateDebtRoutes();
    revalidatePath("/[locale]/accounts", "page");
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}
