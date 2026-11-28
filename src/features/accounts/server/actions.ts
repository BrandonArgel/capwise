"use server";

import { revalidatePath } from "next/cache";
import {
  type AccountDto,
  archiveAccountSchema,
  type CreateAccountInput,
  createAccountSchema,
  type UpdateAccountInput,
  updateAccountSchema,
} from "@/features/accounts/schemas/account-schema";
import { archiveAccount } from "@/features/accounts/server/use-cases/archive-account";
import { createAccount } from "@/features/accounts/server/use-cases/create-account";
import { deleteAccount } from "@/features/accounts/server/use-cases/delete-account";
import { unarchiveAccount } from "@/features/accounts/server/use-cases/unarchive-account";
import { updateAccount } from "@/features/accounts/server/use-cases/update-account";
import { getSession } from "@/shared/auth/session";

type AccountActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "ARCHIVED"
  | "INVALID_CREDIT_FIELDS"
  | "ACCOUNT_HAS_HISTORY"
  | "INTERNAL_ERROR";

type AccountActionResult<T = AccountDto> =
  | { ok: true; data: T }
  | { ok: false; errorCode: AccountActionErrorCode };

function revalidateAccountRoutes() {
  revalidatePath("/[locale]/accounts", "page");
  revalidatePath("/[locale]/dashboard", "page");
  revalidatePath("/[locale]/installments", "page");
}

export async function createAccountAction(
  rawInput: CreateAccountInput,
): Promise<AccountActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = createAccountSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const account = await createAccount(session.user.id, parsed.data);
    revalidateAccountRoutes();
    return { ok: true, data: account };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function updateAccountAction(
  accountId: string,
  rawInput: UpdateAccountInput,
): Promise<AccountActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = archiveAccountSchema.safeParse({ accountId });
  const parsed = updateAccountSchema.safeParse(rawInput);
  if (!idCheck.success || !parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updateAccount(
      session.user.id,
      idCheck.data.accountId,
      parsed.data,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateAccountRoutes();
    return { ok: true, data: result.account };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function archiveAccountAction(
  accountId: string,
): Promise<AccountActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = archiveAccountSchema.safeParse({ accountId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await archiveAccount(session.user.id, parsed.data.accountId);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateAccountRoutes();
    return { ok: true, data: result.account };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function unarchiveAccountAction(
  accountId: string,
): Promise<AccountActionResult> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = archiveAccountSchema.safeParse({ accountId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await unarchiveAccount(
      session.user.id,
      parsed.data.accountId,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateAccountRoutes();
    return { ok: true, data: result.account };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function deleteAccountAction(
  accountId: string,
): Promise<AccountActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = archiveAccountSchema.safeParse({ accountId });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await deleteAccount(session.user.id, parsed.data.accountId);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateAccountRoutes();
    return { ok: true, data: result.account };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}
