import { NextResponse } from "next/server";
import {
  type SinkingFundDomainErrorCode,
  sinkingFundEntryIdSchema,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { deleteSinkingFundEntry } from "@/features/sinking-funds/server/use-cases/delete-sinking-fund-entry";
import { auth } from "@/shared/auth/auth";

function mapErrorStatus(
  code: Extract<
    SinkingFundDomainErrorCode,
    "NOT_FOUND" | "INSUFFICIENT_FUND_BALANCE" | "CONFLICT"
  >,
): number {
  switch (code) {
    case "NOT_FOUND":
      return 404;
    case "CONFLICT":
      return 409;
    case "INSUFFICIENT_FUND_BALANCE":
      return 422;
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
  const idCheck = sinkingFundEntryIdSchema.safeParse({ entryId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_ENTRY_ID" } },
      { status: 400 },
    );
  }

  try {
    const result = await deleteSinkingFundEntry(
      session.user.id,
      idCheck.data.entryId,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapErrorStatus(result.reason) },
      );
    }

    return NextResponse.json({ data: { id: result.id } }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
