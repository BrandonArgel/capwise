import { NextResponse } from "next/server";
import {
  creditCardAccountIdSchema,
  updateCreditCardDebtTermsSchema,
} from "@/features/debts/schemas/debt-schema";
import { updateCreditCardDebtTerms } from "@/features/debts/server/use-cases/update-credit-card-debt-terms";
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
  const idCheck = creditCardAccountIdSchema.safeParse({ accountId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_ACCOUNT_ID" } },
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

  const parsed = updateCreditCardDebtTermsSchema.safeParse(rawBody);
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
    const result = await updateCreditCardDebtTerms(
      session.user.id,
      idCheck.data.accountId,
      parsed.data,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { data: { id: result.id, name: result.name } },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
