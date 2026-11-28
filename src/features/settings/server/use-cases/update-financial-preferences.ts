import { eq } from "drizzle-orm";
import {
  isSupportedTwoDecimalCurrency,
  type UpdateFinancialPreferencesInput,
  updateFinancialPreferencesSchema,
} from "@/features/settings/schemas/settings-schema";
import { db } from "@/shared/db";
import { users } from "@/shared/db/schema/auth";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import type { CurrencyCode } from "@/shared/i18n/currencies";

type UpdateFinancialPreferencesResult =
  | { ok: true; baseCurrency: CurrencyCode; budgetCycleStartDay: number }
  | { ok: false; reason: "NOT_FOUND" };

export async function updateFinancialPreferences(
  userId: string,
  rawInput: UpdateFinancialPreferencesInput,
): Promise<UpdateFinancialPreferencesResult> {
  const input = updateFinancialPreferencesSchema.parse(rawInput);

  const [updated] = await db
    .update(users)
    .set({
      baseCurrency: input.baseCurrency,
      budgetCycleStartDay: input.budgetCycleStartDay,
    })
    .where(eq(users.id, userId))
    .returning({
      baseCurrency: users.baseCurrency,
      budgetCycleStartDay: users.budgetCycleStartDay,
    });

  if (!updated) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  return {
    ok: true,
    baseCurrency: isSupportedTwoDecimalCurrency(updated.baseCurrency)
      ? updated.baseCurrency
      : DEFAULT_CURRENCY_CODE,
    budgetCycleStartDay: updated.budgetCycleStartDay,
  };
}
