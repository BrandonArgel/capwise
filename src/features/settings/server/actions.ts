"use server";

import { revalidatePath } from "next/cache";
import {
  type UpdateFinancialPreferencesInput,
  type UpdateProfileInput,
  updateFinancialPreferencesSchema,
  updateProfileSchema,
} from "@/features/settings/schemas/settings-schema";
import { updateFinancialPreferences } from "@/features/settings/server/use-cases/update-financial-preferences";
import { updateProfile } from "@/features/settings/server/use-cases/update-profile";
import { getSession } from "@/shared/auth/session";
import type { CurrencyCode } from "@/shared/i18n/currencies";

type SettingsActionErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "INTERNAL_ERROR";

type SettingsActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; errorCode: SettingsActionErrorCode };

export async function updateProfileAction(
  rawInput: UpdateProfileInput,
): Promise<SettingsActionResult<{ name: string }>> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = updateProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updateProfile(session.user.id, parsed.data);
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidatePath("/[locale]", "layout");
    revalidatePath("/[locale]/settings", "page");
    revalidatePath("/[locale]/dashboard", "page");
    return { ok: true, data: { name: result.name } };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}

export async function updateFinancialPreferencesAction(
  rawInput: UpdateFinancialPreferencesInput,
): Promise<
  SettingsActionResult<{
    baseCurrency: CurrencyCode;
    budgetCycleStartDay: number;
  }>
> {
  const session = await getSession();
  if (!session?.user) {
    return { ok: false, errorCode: "UNAUTHORIZED" };
  }

  const parsed = updateFinancialPreferencesSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR" };
  }

  try {
    const result = await updateFinancialPreferences(
      session.user.id,
      parsed.data,
    );
    if (!result.ok) {
      return { ok: false, errorCode: result.reason };
    }

    revalidatePath("/[locale]", "layout");
    revalidatePath("/[locale]/settings", "page");
    revalidatePath("/[locale]/dashboard", "page");
    revalidatePath("/[locale]/accounts", "page");
    revalidatePath("/[locale]/budgets", "page");
    revalidatePath("/[locale]/installments", "page");
    revalidatePath("/[locale]/sinking-funds", "page");

    return {
      ok: true,
      data: {
        baseCurrency: result.baseCurrency,
        budgetCycleStartDay: result.budgetCycleStartDay,
      },
    };
  } catch {
    return { ok: false, errorCode: "INTERNAL_ERROR" };
  }
}
