import { NextResponse } from "next/server";
import {
  deleteTransferSchema,
  type TransferDomainErrorCode,
} from "@/features/transactions/schemas/transfer-schema";
import { deleteTransfer } from "@/features/transactions/server/use-cases/delete-transfer";
import { auth } from "@/shared/auth/auth";

function mapTransferDeleteStatus(
  code: Extract<
    TransferDomainErrorCode,
    | "NOT_FOUND"
    | "CONFLICT"
    | "REVERSAL_INSUFFICIENT_FUNDS"
    | "REVERSAL_CREDIT_LIMIT_EXCEEDED"
  >,
): number {
  switch (code) {
    case "NOT_FOUND":
      return 404;
    case "CONFLICT":
      return 409;
    case "REVERSAL_INSUFFICIENT_FUNDS":
    case "REVERSAL_CREDIT_LIMIT_EXCEEDED":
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
  const idCheck = deleteTransferSchema.safeParse({ transactionId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_TRANSACTION_ID" } },
      { status: 400 },
    );
  }

  try {
    const result = await deleteTransfer(
      session.user.id,
      idCheck.data.transactionId,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapTransferDeleteStatus(result.reason) },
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
