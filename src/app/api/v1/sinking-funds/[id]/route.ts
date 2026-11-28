import { NextResponse } from "next/server";
import { z } from "zod";
import {
  type SinkingFundDomainErrorCode,
  sinkingFundIdSchema,
  updateSinkingFundSchema,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { archiveSinkingFund } from "@/features/sinking-funds/server/use-cases/archive-sinking-fund";
import { deleteSinkingFund } from "@/features/sinking-funds/server/use-cases/delete-sinking-fund";
import { unarchiveSinkingFund } from "@/features/sinking-funds/server/use-cases/unarchive-sinking-fund";
import { updateSinkingFund } from "@/features/sinking-funds/server/use-cases/update-sinking-fund";
import { auth } from "@/shared/auth/auth";

const patchActionSchema = z.object({
  action: z.enum(["archive", "restore"]),
});

function mapErrorStatus(code: SinkingFundDomainErrorCode): number {
  switch (code) {
    case "NOT_FOUND":
    case "CATEGORY_NOT_FOUND":
    case "ACCOUNT_NOT_FOUND":
      return 404;
    case "CONFLICT":
    case "FUND_HAS_HISTORY":
      return 409;
    default:
      return 422;
  }
}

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
  const idCheck = sinkingFundIdSchema.safeParse({ fundId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_FUND_ID" } },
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

  const actionCheck = patchActionSchema.safeParse(rawBody);
  if (actionCheck.success) {
    try {
      const result =
        actionCheck.data.action === "archive"
          ? await archiveSinkingFund(session.user.id, idCheck.data.fundId)
          : await unarchiveSinkingFund(session.user.id, idCheck.data.fundId);

      if (!result.ok) {
        return NextResponse.json(
          { error: { code: result.reason } },
          { status: 404 },
        );
      }

      return NextResponse.json(
        { data: { id: result.id, name: result.name } },
        { status: 200 },
      );
    } catch {
      return NextResponse.json(
        { error: { code: "INTERNAL_ERROR" } },
        { status: 500 },
      );
    }
  }

  const parsed = updateSinkingFundSchema.safeParse(rawBody);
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
    const result = await updateSinkingFund(
      session.user.id,
      idCheck.data.fundId,
      parsed.data,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapErrorStatus(result.reason) },
      );
    }

    return NextResponse.json(
      { data: { id: result.id, name: result.name } },
      { status: 200 },
    );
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
  const idCheck = sinkingFundIdSchema.safeParse({ fundId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_FUND_ID" } },
      { status: 400 },
    );
  }

  const url = new URL(request.url);
  const permanent = url.searchParams.get("permanent") === "true";

  try {
    if (permanent) {
      const result = await deleteSinkingFund(
        session.user.id,
        idCheck.data.fundId,
      );
      if (!result.ok) {
        return NextResponse.json(
          { error: { code: result.reason } },
          { status: mapErrorStatus(result.reason) },
        );
      }

      return NextResponse.json(
        { data: { id: result.id, name: result.name } },
        { status: 200 },
      );
    }

    const result = await archiveSinkingFund(
      session.user.id,
      idCheck.data.fundId,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { data: { id: result.id, name: result.name } },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
