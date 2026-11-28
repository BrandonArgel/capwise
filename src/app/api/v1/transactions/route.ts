import { NextResponse } from "next/server";
import {
  createExpenseSchema,
  type ExpenseDomainErrorCode,
} from "@/features/transactions/schemas/expense-schema";
import { createExpense } from "@/features/transactions/server/use-cases/create-expense";
import { auth } from "@/shared/auth/auth";

function resolveErrorStatus(reason: ExpenseDomainErrorCode): number {
  switch (reason) {
    case "ACCOUNT_NOT_FOUND":
    case "CATEGORY_NOT_FOUND":
    case "FIXED_EXPENSE_NOT_FOUND":
    case "NO_ACTIVE_PERIOD":
    case "NOT_FOUND":
      return 404;
    case "FIXED_EXPENSE_ALREADY_PAID":
    case "CONFLICT":
      return 409;
    default:
      return 400;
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

  const parsed = createExpenseSchema.safeParse(rawBody);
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
    const result = await createExpense(session.user.id, parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: resolveErrorStatus(result.reason) },
      );
    }

    return NextResponse.json({ data: result.expense }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
