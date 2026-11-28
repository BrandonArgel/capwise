import { and, eq, isNotNull } from "drizzle-orm";
import {
  type AccountDto,
  archiveAccountSchema,
} from "@/features/accounts/schemas/account-schema";
import { mapAccountRowToDto } from "@/features/accounts/utils/account-math";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";

type UnarchiveAccountResult =
  | { ok: true; account: AccountDto }
  | { ok: false; reason: "NOT_FOUND" };

export async function unarchiveAccount(
  userId: string,
  accountId: string,
): Promise<UnarchiveAccountResult> {
  const parsed = archiveAccountSchema.parse({ accountId });

  return db.transaction(async (tx) => {
    const [restored] = await tx
      .update(accounts)
      .set({ archivedAt: null })
      .where(
        and(
          eq(accounts.id, parsed.accountId),
          eq(accounts.userId, userId),
          isNotNull(accounts.archivedAt),
        ),
      )
      .returning();

    if (!restored) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return { ok: true, account: mapAccountRowToDto(restored) };
  });
}
