import { NextResponse } from "next/server";
import {
  createTransferSchema,
  type TransferDomainErrorCode,
} from "@/features/transactions/schemas/transfer-schema";
import { listRecentTransfers } from "@/features/transactions/server/queries/list-recent-transfers";
import { createTransfer } from "@/features/transactions/server/use-cases/create-transfer";
import { auth } from "@/shared/auth/auth";

function mapTransferErrorStatus(code: TransferDomainErrorCode): number {
  switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "NOT_FOUND":
      return 404;
    case "CONFLICT":
      return 409;
    case "SAME_ACCOUNT":
    case "INVALID_SOURCE_ACCOUNT":
    case "DESTINATION_AMOUNT_REQUIRED":
    case "INSUFFICIENT_FUNDS":
    case "EXCEEDS_CREDIT_DEBT":
    case "REVERSAL_INSUFFICIENT_FUNDS":
    case "REVERSAL_CREDIT_LIMIT_EXCEEDED":
      return 422;
  }
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED" } },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? "10");
  const limit = Number.isFinite(rawLimit)
    ? Math.min(50, Math.max(1, Math.trunc(rawLimit)))
    : 10;

  try {
    const data = await listRecentTransfers(session.user.id, limit);
    return NextResponse.json({ data }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED" } },
      { status: 401 },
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

  const parsed = createTransferSchema.safeParse(rawBody);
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
    const result = await createTransfer(session.user.id, parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapTransferErrorStatus(result.reason) },
      );
    }

    return NextResponse.json({ data: result.transfer }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
