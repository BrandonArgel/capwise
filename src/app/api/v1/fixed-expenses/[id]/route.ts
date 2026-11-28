import { NextResponse } from "next/server";
import {
  deleteFixedExpenseSchema,
  updateFixedExpenseSchema,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import { deleteFixedExpense } from "@/features/budget-periods/server/use-cases/delete-fixed-expense";
import { updateFixedExpense } from "@/features/budget-periods/server/use-cases/update-fixed-expense";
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
  const idCheck = deleteFixedExpenseSchema.safeParse({ fixedExpenseId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_FIXED_EXPENSE_ID" } },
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

  const parsed = updateFixedExpenseSchema.safeParse(rawBody);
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
    const result = await updateFixedExpense(
      session.user.id,
      idCheck.data.fixedExpenseId,
      parsed.data,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: 404 },
      );
    }

    return NextResponse.json({ data: result.fixedExpense }, { status: 200 });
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
  const idCheck = deleteFixedExpenseSchema.safeParse({ fixedExpenseId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_FIXED_EXPENSE_ID" } },
      { status: 400 },
    );
  }

  try {
    const result = await deleteFixedExpense(
      session.user.id,
      idCheck.data.fixedExpenseId,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: 404 },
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
