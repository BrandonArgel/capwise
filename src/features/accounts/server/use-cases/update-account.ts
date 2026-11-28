import { and, eq } from "drizzle-orm";
import {
  type AccountDto,
  type UpdateAccountInput,
  updateAccountSchema,
} from "@/features/accounts/schemas/account-schema";
import {
  computePaymentDueOffsetDays,
  mapAccountRowToDto,
} from "@/features/accounts/utils/account-math";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";

type UpdateAccountResult =
  | { ok: true; account: AccountDto }
  | { ok: false; reason: "NOT_FOUND" | "ARCHIVED" | "INVALID_CREDIT_FIELDS" };

export async function updateAccount(
  userId: string,
  accountId: string,
  rawInput: UpdateAccountInput,
): Promise<UpdateAccountResult> {
  const input = updateAccountSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(accounts)
      .where(and(eq(accounts.id, accountId), eq(accounts.userId, userId)))
      .limit(1);

    if (!existing) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    if (existing.archivedAt !== null) {
      return { ok: false, reason: "ARCHIVED" };
    }

    const isCreditCard = existing.type === "credit_card";

    if (!isCreditCard) {
      if (
        input.creditLimitMinorUnits != null ||
        input.closingDay != null ||
        input.dueDay != null
      ) {
        return { ok: false, reason: "INVALID_CREDIT_FIELDS" };
      }

      const [updated] = await tx
        .update(accounts)
        .set({
          name: input.name,
          color: input.color === undefined ? existing.color : input.color,
        })
        .where(and(eq(accounts.id, accountId), eq(accounts.userId, userId)))
        .returning();

      if (!updated) {
        return { ok: false, reason: "NOT_FOUND" };
      }

      return { ok: true, account: mapAccountRowToDto(updated) };
    }

    const nextCreditLimit = input.creditLimitMinorUnits ?? existing.creditLimit;
    const nextClosingDay = input.closingDay ?? existing.statementClosingDay;
    const nextDueDay = input.dueDay ?? existing.paymentDueDay;

    if (
      nextCreditLimit === null ||
      nextCreditLimit <= 0 ||
      nextClosingDay === null ||
      nextDueDay === null
    ) {
      return { ok: false, reason: "INVALID_CREDIT_FIELDS" };
    }

    const [updated] = await tx
      .update(accounts)
      .set({
        name: input.name,
        color: input.color === undefined ? existing.color : input.color,
        creditLimit: nextCreditLimit,
        statementClosingDay: nextClosingDay,
        paymentDueDay: nextDueDay,
        paymentDueOffsetDays: computePaymentDueOffsetDays(
          nextClosingDay,
          nextDueDay,
        ),
      })
      .where(and(eq(accounts.id, accountId), eq(accounts.userId, userId)))
      .returning();

    if (!updated) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return { ok: true, account: mapAccountRowToDto(updated) };
  });
}
