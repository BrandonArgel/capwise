import { NextResponse } from "next/server";
import {
  debtIdSchema,
  recordDebtPaymentSchema,
} from "@/features/debts/schemas/debt-schema";
import { recordDebtPayment } from "@/features/debts/server/use-cases/record-debt-payment";
import { auth } from "@/shared/auth/auth";

export async function POST(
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
  const idCheck = debtIdSchema.safeParse({ debtId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_DEBT_ID" } },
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

  const parsed = recordDebtPaymentSchema.safeParse(rawBody);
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
    const result = await recordDebtPayment(
      session.user.id,
      idCheck.data.debtId,
      parsed.data,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: result.reason === "NOT_FOUND" ? 404 : 409 },
      );
    }

    return NextResponse.json({ data: result }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
