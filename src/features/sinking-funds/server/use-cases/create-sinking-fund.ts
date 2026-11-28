import { and, eq, isNull } from "drizzle-orm";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import {
  type CreateSinkingFundInput,
  createSinkingFundSchema,
  type SinkingFundDomainErrorCode,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import { db } from "@/shared/db";
import { sinkingFunds } from "@/shared/db/schema/accounts";
import { users } from "@/shared/db/schema/auth";
import { budgetCategories } from "@/shared/db/schema/budgets";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";

type CreateSinkingFundResult =
  | { ok: true; id: string; name: string }
  | { ok: false; reason: SinkingFundDomainErrorCode };

export async function createSinkingFund(
  userId: string,
  rawInput: CreateSinkingFundInput,
): Promise<CreateSinkingFundResult> {
  const input = createSinkingFundSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [[owner], [category]] = await Promise.all([
      tx
        .select({ baseCurrency: users.baseCurrency })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
      input.categoryId
        ? tx
            .select({ id: budgetCategories.id })
            .from(budgetCategories)
            .where(
              and(
                eq(budgetCategories.id, input.categoryId),
                eq(budgetCategories.userId, userId),
                isNull(budgetCategories.archivedAt),
              ),
            )
            .limit(1)
        : Promise.resolve([undefined]),
    ]);

    if (input.categoryId && !category) {
      return { ok: false, reason: "CATEGORY_NOT_FOUND" };
    }

    const currencyCode = isSupportedAccountCurrencyCode(owner?.baseCurrency)
      ? owner.baseCurrency
      : DEFAULT_CURRENCY_CODE;

    const [created] = await tx
      .insert(sinkingFunds)
      .values({
        userId,
        name: input.name,
        currencyCode,
        targetAmount: input.targetAmountMinorUnits,
        currentAmount: 0,
        targetDate: input.targetDate ?? null,
        categoryId: category?.id ?? null,
        color: input.color ?? null,
        status: "active",
      })
      .returning({ id: sinkingFunds.id, name: sinkingFunds.name });

    if (!created) {
      throw new Error("Failed to insert sinking fund.");
    }

    return { ok: true, id: created.id, name: created.name };
  });
}
