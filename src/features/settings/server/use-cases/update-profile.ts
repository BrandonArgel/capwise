import { eq } from "drizzle-orm";
import {
  type UpdateProfileInput,
  updateProfileSchema,
} from "@/features/settings/schemas/settings-schema";
import { db } from "@/shared/db";
import { users } from "@/shared/db/schema/auth";

type UpdateProfileResult =
  | { ok: true; name: string }
  | { ok: false; reason: "NOT_FOUND" };

export async function updateProfile(
  userId: string,
  rawInput: UpdateProfileInput,
): Promise<UpdateProfileResult> {
  const input = updateProfileSchema.parse(rawInput);

  const [updated] = await db
    .update(users)
    .set({ name: input.name })
    .where(eq(users.id, userId))
    .returning({ name: users.name });

  if (!updated) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  return { ok: true, name: updated.name };
}
