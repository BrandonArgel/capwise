import { and, eq } from "drizzle-orm";
import {
  isSupportedTwoDecimalCurrency,
  type UpdateFinancialPreferencesInput,
  updateFinancialPreferencesSchema,
} from "@/features/settings/schemas/settings-schema";
import { db } from "@/shared/db";
import { users } from "@/shared/db/schema/auth";
import { budgetPeriods } from "@/shared/db/schema/budgets";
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

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ baseCurrency: users.baseCurrency })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!existing) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const [updated] = await tx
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

    if (existing.baseCurrency !== input.baseCurrency) {
      await tx
        .update(budgetPeriods)
        .set({ currencyCode: input.baseCurrency })
        .where(
          and(
            eq(budgetPeriods.userId, userId),
            eq(budgetPeriods.status, "active"),
          ),
        );
    }

    return {
      ok: true,
      baseCurrency: isSupportedTwoDecimalCurrency(updated.baseCurrency)
        ? updated.baseCurrency
        : DEFAULT_CURRENCY_CODE,
      budgetCycleStartDay: updated.budgetCycleStartDay,
    };
  });
}
