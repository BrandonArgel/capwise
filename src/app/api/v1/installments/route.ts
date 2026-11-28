import { NextResponse } from "next/server";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import {
  createInstallmentPlanSchema,
  type InstallmentDomainErrorCode,
} from "@/features/installments/schemas/installment-schema";
import { listInstallmentPlans } from "@/features/installments/server/queries/list-installment-plans";
import { createInstallmentPlan } from "@/features/installments/server/use-cases/create-installment-plan";
import { auth } from "@/shared/auth/auth";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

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

  const baseCurrency = isSupportedAccountCurrencyCode(session.user.baseCurrency)
    ? session.user.baseCurrency
    : DEFAULT_CURRENCY_CODE;

  try {
    const data = await listInstallmentPlans(session.user.id, { baseCurrency });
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

  const parsed = createInstallmentPlanSchema.safeParse(rawBody);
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
    const result = await createInstallmentPlan(session.user.id, parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapInstallmentErrorStatus(result.reason) },
      );
    }

    return NextResponse.json({ data: { id: result.id } }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
