import { NextResponse } from "next/server";
import { deleteUserAccount } from "@/features/settings/server/use-cases/delete-user-account";
import { auth } from "@/shared/auth/auth";

const BETTER_AUTH_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
  "better-auth.session_data",
  "__Secure-better-auth.session_data",
] as const;

export async function DELETE(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED" } },
      { status: 401 },
    );
  }

  try {
    const signOutResponse = await auth.api
      .signOut({
        headers: request.headers,
        asResponse: true,
      })
      .catch(() => null);

    const result = await deleteUserAccount(session.user.id);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: result.reason } },
        { status: 404 },
      );
    }

    const response = NextResponse.json(
      { data: { deleted: true } },
      { status: 200 },
    );

    if (signOutResponse) {
      for (const cookieHeader of signOutResponse.headers.getSetCookie()) {
        response.headers.append("set-cookie", cookieHeader);
      }
    }

    for (const cookieName of BETTER_AUTH_COOKIE_NAMES) {
      response.cookies.set(cookieName, "", {
        maxAge: 0,
        path: "/",
        httpOnly: true,
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR" } },
      { status: 500 },
    );
  }
}
