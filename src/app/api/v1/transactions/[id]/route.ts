import { NextResponse } from "next/server";
import { deleteExpenseSchema } from "@/features/transactions/schemas/expense-schema";
import { deleteExpense } from "@/features/transactions/server/use-cases/delete-expense";
import { auth } from "@/shared/auth/auth";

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
  const idCheck = deleteExpenseSchema.safeParse({ transactionId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_TRANSACTION_ID" } },
      { status: 400 },
    );
  }

  try {
    const result = await deleteExpense(
      session.user.id,
      idCheck.data.transactionId,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: result.reason === "NOT_FOUND" ? 404 : 409 },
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
