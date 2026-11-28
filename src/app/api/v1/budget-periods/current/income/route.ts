import { NextResponse } from "next/server";
import {
  type UpdatePeriodIncomeErrorCode,
  updatePeriodIncomeSchema,
} from "@/features/budget-periods/schemas/period-income-schema";
import { updatePeriodIncome } from "@/features/budget-periods/server/use-cases/update-period-income";
import { auth } from "@/shared/auth/auth";

function resolveStatus(reason: UpdatePeriodIncomeErrorCode): number {
  switch (reason) {
    case "NO_ACTIVE_PERIOD":
    case "ACCOUNT_NOT_FOUND":
      return 404;
    case "CONFLICT":
      return 409;
    default:
      return 400;
  }
}

export async function PATCH(request: Request) {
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

  const parsed = updatePeriodIncomeSchema.safeParse(rawBody);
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
    const result = await updatePeriodIncome(session.user.id, parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: resolveStatus(result.reason) },
      );
    }

    return NextResponse.json({ data: result.summary }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
