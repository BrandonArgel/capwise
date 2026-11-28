import { NextResponse } from "next/server";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import {
  createSinkingFundSchema,
  type SinkingFundDomainErrorCode,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { listSinkingFundsOverview } from "@/features/sinking-funds/server/queries/list-sinking-funds-overview";
import { createSinkingFund } from "@/features/sinking-funds/server/use-cases/create-sinking-fund";
import { auth } from "@/shared/auth/auth";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

function mapSinkingFundErrorStatus(code: SinkingFundDomainErrorCode): number {
  switch (code) {
    case "NOT_FOUND":
    case "CATEGORY_NOT_FOUND":
    case "ACCOUNT_NOT_FOUND":
      return 404;
    case "CONFLICT":
    case "FUND_HAS_HISTORY":
      return 409;
    default:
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
    const data = await listSinkingFundsOverview(session.user.id, {
      baseCurrency,
    });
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

  const parsed = createSinkingFundSchema.safeParse(rawBody);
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
    const result = await createSinkingFund(session.user.id, parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: mapSinkingFundErrorStatus(result.reason) },
      );
    }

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
