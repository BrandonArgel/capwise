import { NextResponse } from "next/server";
import {
  archiveAccountSchema,
  updateAccountSchema,
} from "@/features/accounts/schemas/account-schema";
import { archiveAccount } from "@/features/accounts/server/use-cases/archive-account";
import { deleteAccount } from "@/features/accounts/server/use-cases/delete-account";
import { updateAccount } from "@/features/accounts/server/use-cases/update-account";
import { auth } from "@/shared/auth/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED" } },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const idCheck = archiveAccountSchema.safeParse({ accountId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_ACCOUNT_ID" } },
      { status: 400 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON" } },
      { status: 400 },
    );
  }

  const parsed = updateAccountSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          issues: parsed.error.issues,
        },
      },
      { status: 400 },
    );
  }

  try {
    const result = await updateAccount(
      session.user.id,
      idCheck.data.accountId,
      parsed.data,
    );
    if (!result.ok) {
      const status = result.reason === "NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ error: { code: result.reason } }, { status });
    }

    return NextResponse.json({ data: result.account }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED" } },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const idCheck = archiveAccountSchema.safeParse({ accountId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_ACCOUNT_ID" } },
      { status: 400 },
    );
  }

  const url = new URL(request.url);
  const permanent = url.searchParams.get("permanent") === "true";

  try {
    if (permanent) {
      const result = await deleteAccount(
        session.user.id,
        idCheck.data.accountId,
      );
      if (!result.ok) {
        const status = result.reason === "ACCOUNT_HAS_HISTORY" ? 409 : 404;
        return NextResponse.json(
          { error: { code: result.reason } },
          { status },
        );
      }

      return NextResponse.json({ data: result.account }, { status: 200 });
    }

    const result = await archiveAccount(
      session.user.id,
      idCheck.data.accountId,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: 404 },
      );
    }

    return NextResponse.json({ data: result.account }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
