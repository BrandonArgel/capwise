"use server";

import { revalidatePath } from "next/cache";
import {
  type CreateSinkingFundInput,
  createSinkingFundSchema,
  type RecordSinkingFundEntryInput,
  recordSinkingFundEntrySchema,
  type SinkingFundDomainErrorCode,
  sinkingFundEntryIdSchema,
  sinkingFundIdSchema,
  type UpdateSinkingFundInput,
  updateSinkingFundSchema,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { archiveSinkingFund } from "@/features/sinking-funds/server/use-cases/archive-sinking-fund";
import { createSinkingFund } from "@/features/sinking-funds/server/use-cases/create-sinking-fund";
import { deleteSinkingFund } from "@/features/sinking-funds/server/use-cases/delete-sinking-fund";
import { deleteSinkingFundEntry } from "@/features/sinking-funds/server/use-cases/delete-sinking-fund-entry";
import { recordSinkingFundEntry } from "@/features/sinking-funds/server/use-cases/record-sinking-fund-entry";
import { unarchiveSinkingFund } from "@/features/sinking-funds/server/use-cases/unarchive-sinking-fund";
import { updateSinkingFund } from "@/features/sinking-funds/server/use-cases/update-sinking-fund";
import { getSession } from "@/shared/auth/session";

export type SinkingFundActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR"
  | SinkingFundDomainErrorCode;

type SinkingFundActionResult<T = { id: string; name?: string }> =
  | { ok: true; data: T }
  | { ok: false; errorCode: SinkingFundActionErrorCode };

function revalidateSinkingFundRoutes() {
  revalidatePath("/[locale]/sinking-funds", "page");
  revalidatePath("/[locale]/accounts", "page");
  revalidatePath("/[locale]/dashboard", "page");
}

export async function createSinkingFundAction(
  rawInput: CreateSinkingFundInput,
): Promise<SinkingFundActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = createSinkingFundSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await createSinkingFund(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateSinkingFundRoutes();
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function updateSinkingFundAction(
  fundId: string,
  rawInput: UpdateSinkingFundInput,
): Promise<SinkingFundActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = sinkingFundIdSchema.safeParse({ fundId });
  const parsed = updateSinkingFundSchema.safeParse(rawInput);
  if (!idCheck.success || !parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updateSinkingFund(
      session.user.id,
      idCheck.data.fundId,
      parsed.data,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateSinkingFundRoutes();
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function archiveSinkingFundAction(
  fundId: string,
): Promise<SinkingFundActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = sinkingFundIdSchema.safeParse({ fundId });
  if (!idCheck.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await archiveSinkingFund(
      session.user.id,
      idCheck.data.fundId,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateSinkingFundRoutes();
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function unarchiveSinkingFundAction(
  fundId: string,
): Promise<SinkingFundActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = sinkingFundIdSchema.safeParse({ fundId });
  if (!idCheck.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await unarchiveSinkingFund(
      session.user.id,
      idCheck.data.fundId,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateSinkingFundRoutes();
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function deleteSinkingFundAction(
  fundId: string,
): Promise<SinkingFundActionResult<{ id: string; name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = sinkingFundIdSchema.safeParse({ fundId });
  if (!idCheck.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await deleteSinkingFund(
      session.user.id,
      idCheck.data.fundId,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateSinkingFundRoutes();
    return { ok: true, data: { id: result.id, name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function recordSinkingFundEntryAction(
  rawInput: RecordSinkingFundEntryInput,
): Promise<SinkingFundActionResult<{ id: string; sinkingFundId: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = recordSinkingFundEntrySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await recordSinkingFundEntry(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateSinkingFundRoutes();
    return {
      ok: true,
      data: { id: result.id, sinkingFundId: result.sinkingFundId },
    };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function deleteSinkingFundEntryAction(
  entryId: string,
): Promise<SinkingFundActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const idCheck = sinkingFundEntryIdSchema.safeParse({ entryId });
  if (!idCheck.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await deleteSinkingFundEntry(
      session.user.id,
      idCheck.data.entryId,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidateSinkingFundRoutes();
    return { ok: true, data: { id: result.id } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}
