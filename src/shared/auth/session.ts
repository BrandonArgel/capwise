import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { cache } from "react";
import { db } from "@/shared/db";
import { budgetTemplates } from "@/shared/db/schema/budgets";
import { auth } from "./auth";

export const getSession = cache(async () => {
  return auth.api.getSession({
    headers: await headers(),
  });
});

export const getServerAuthState = cache(async () => {
  const session = await getSession();
  if (!session?.user) {
    return {
      session: null,
      user: null,
      hasCompletedOnboarding: false,
    } as const;
  }

  const existingTemplates = await db
    .select({ id: budgetTemplates.id })
    .from(budgetTemplates)
    .where(eq(budgetTemplates.userId, session.user.id))
    .limit(1);

  return {
    session,
    user: session.user,
    hasCompletedOnboarding: existingTemplates.length > 0,
  };
});
