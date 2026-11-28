import {
  type AccountDto,
  type CreateAccountInput,
  createAccountSchema,
} from "@/features/accounts/schemas/account-schema";
import {
  computePaymentDueOffsetDays,
  mapAccountRowToDto,
} from "@/features/accounts/utils/account-math";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";

export async function createAccount(
  userId: string,
  rawInput: CreateAccountInput,
): Promise<AccountDto> {
  const input = createAccountSchema.parse(rawInput);

  const currentBalance =
    input.type === "credit_card"
      ? input.initialBalanceMinorUnits === 0
        ? 0
        : -input.initialBalanceMinorUnits
      : input.initialBalanceMinorUnits;

  const isCreditCard = input.type === "credit_card";
  const creditLimit = isCreditCard ? input.creditLimitMinorUnits : null;
  const statementClosingDay = isCreditCard ? input.closingDay : null;
  const paymentDueDay = isCreditCard ? input.dueDay : null;
  const paymentDueOffsetDays = isCreditCard
    ? computePaymentDueOffsetDays(input.closingDay, input.dueDay)
    : null;

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(accounts)
      .values({
        userId,
        name: input.name,
        type: input.type,
        currencyCode: input.currencyCode,
        currentBalance,
        creditLimit,
        statementClosingDay,
        paymentDueDay,
        paymentDueOffsetDays,
        color: input.color ?? null,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to insert account.");
    }

    return mapAccountRowToDto(created, { canDelete: true });
  });
}
