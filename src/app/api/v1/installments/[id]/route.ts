import { NextResponse } from "next/server";
import {
  type InstallmentDomainErrorCode,
  installmentPlanIdSchema,
  patchInstallmentPlanSchema,
} from "@/features/installments/schemas/installment-schema";
import { advanceInstallment } from "@/features/installments/server/use-cases/advance-installment";
import { deleteInstallmentPlan } from "@/features/installments/server/use-cases/delete-installment-plan";
import { settleInstallmentPlan } from "@/features/installments/server/use-cases/settle-installment-plan";
import { auth } from "@/shared/auth/auth";

function mapInstallmentErrorStatus(code: InstallmentDomainErrorCode): number {
  switch (code) {
    case "NOT_FOUND":
    case "ACCOUNT_NOT_FOUND":
    case "CATEGORY_NOT_FOUND":
      return 404;
    case "CONFLICT":
      return 409;
    case "NOT_CREDIT_CARD":
    case "CREDIT_LIMIT_EXCEEDED":
    case "ALREADY_SETTLED":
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
  const idCheck = installmentPlanIdSchema.safeParse({ id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_INSTALLMENT_PLAN_ID" } },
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

  const parsed = patchInstallmentPlanSchema.safeParse(rawBody);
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
    const result =
      parsed.data.action === "advance"
        ? await advanceInstallment(session.user.id, idCheck.data.id)
        : await settleInstallmentPlan(session.user.id, idCheck.data.id);

    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapInstallmentErrorStatus(result.reason) },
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
  const idCheck = installmentPlanIdSchema.safeParse({ id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_INSTALLMENT_PLAN_ID" } },
      { status: 400 },
    );
  }

  try {
    const result = await deleteInstallmentPlan(
      session.user.id,
      idCheck.data.id,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapInstallmentErrorStatus(result.reason) },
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
