import { NextResponse } from "next/server";
import { updateFinancialPreferencesSchema } from "@/features/settings/schemas/settings-schema";
import { updateFinancialPreferences } from "@/features/settings/server/use-cases/update-financial-preferences";
import { auth } from "@/shared/auth/auth";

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

  const parsed = updateFinancialPreferencesSchema.safeParse(rawBody);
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
    const result = await updateFinancialPreferences(
      session.user.id,
      parsed.data,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        data: {
          baseCurrency: result.baseCurrency,
          budgetCycleStartDay: result.budgetCycleStartDay,
        },
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
