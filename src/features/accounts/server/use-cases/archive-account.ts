import { and, eq, isNull } from "drizzle-orm";
import {
  type AccountDto,
  archiveAccountSchema,
} from "@/features/accounts/schemas/account-schema";
import { mapAccountRowToDto } from "@/features/accounts/utils/account-math";
import { db } from "@/shared/db";
import { accounts } from "@/shared/db/schema/accounts";

type ArchiveAccountResult =
  | { ok: true; account: AccountDto }
  | { ok: false; reason: "NOT_FOUND" };

export async function archiveAccount(
  userId: string,
  accountId: string,
): Promise<ArchiveAccountResult> {
  const parsed = archiveAccountSchema.parse({ accountId });

  return db.transaction(async (tx) => {
    const [archived] = await tx
      .update(accounts)
      .set({ archivedAt: new Date() })
      .where(
        and(
          eq(accounts.id, parsed.accountId),
          eq(accounts.userId, userId),
          isNull(accounts.archivedAt),
        ),
      )
      .returning();

    if (!archived) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    return { ok: true, account: mapAccountRowToDto(archived) };
  });
}
