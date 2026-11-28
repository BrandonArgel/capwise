import { NextResponse } from "next/server";
import {
  createAccountSchema,
  isSupportedAccountCurrencyCode,
} from "@/features/accounts/schemas/account-schema";
import { listAccounts } from "@/features/accounts/server/queries/list-accounts";
import { createAccount } from "@/features/accounts/server/use-cases/create-account";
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

  const url = new URL(request.url);
  const includeArchived = url.searchParams.get("includeArchived") === "true";
  const userBaseCurrency = isSupportedAccountCurrencyCode(
    session.user.baseCurrency,
  )
    ? session.user.baseCurrency
    : DEFAULT_CURRENCY_CODE;

  try {
    const data = await listAccounts(session.user.id, {
      includeArchived,
      baseCurrency: userBaseCurrency,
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

  const parsed = createAccountSchema.safeParse(rawBody);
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
    const account = await createAccount(session.user.id, parsed.data);
    return NextResponse.json({ data: account }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
