import { NextResponse } from "next/server";
import {
  recordSinkingFundEntrySchema,
  type SinkingFundDomainErrorCode,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { recordSinkingFundEntry } from "@/features/sinking-funds/server/use-cases/record-sinking-fund-entry";
import { auth } from "@/shared/auth/auth";

function mapErrorStatus(code: SinkingFundDomainErrorCode): number {
  switch (code) {
    case "NOT_FOUND":
    case "ACCOUNT_NOT_FOUND":
      return 404;
    case "CONFLICT":
      return 409;
    default:
      return 422;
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

  const parsed = recordSinkingFundEntrySchema.safeParse(rawBody);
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
    const result = await recordSinkingFundEntry(session.user.id, parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapErrorStatus(result.reason) },
      );
    }

    return NextResponse.json(
      { data: { id: result.id, sinkingFundId: result.sinkingFundId } },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
