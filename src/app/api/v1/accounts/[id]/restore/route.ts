import { NextResponse } from "next/server";
import { archiveAccountSchema } from "@/features/accounts/schemas/account-schema";
import { unarchiveAccount } from "@/features/accounts/server/use-cases/unarchive-account";
import { auth } from "@/shared/auth/auth";

export async function POST(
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
  const idCheck = archiveAccountSchema.safeParse({ accountId: id });
  if (!idCheck.success) {
    return NextResponse.json(
      { error: { code: "INVALID_ACCOUNT_ID" } },
      { status: 400 },
    );
  }

  try {
    const result = await unarchiveAccount(
      session.user.id,
      idCheck.data.accountId,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: 404 },
      );
    }

    return NextResponse.json({ data: result.account }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
