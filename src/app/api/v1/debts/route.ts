import { NextResponse } from "next/server";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import { createDebtSchema } from "@/features/debts/schemas/debt-schema";
import { getDebtsOverview } from "@/features/debts/server/queries/get-debts-overview";
import { createDebt } from "@/features/debts/server/use-cases/create-debt";
import { auth } from "@/shared/auth/auth";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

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
    const data = await getDebtsOverview(session.user.id, { baseCurrency });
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

  const parsed = createDebtSchema.safeParse(rawBody);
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
    const result = await createDebt(session.user.id, parsed.data);
    return NextResponse.json(
      { data: { id: result.id, name: result.name } },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
