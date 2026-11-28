import { eq } from "drizzle-orm";
import {
  type UpdateProfileInput,
  updateProfileSchema,
} from "@/features/settings/schemas/settings-schema";
import { db } from "@/shared/db";
import { user } from "@/shared/db/schema/auth";

type UpdateProfileResult =
  | { ok: true; name: string }
  | { ok: false; reason: "NOT_FOUND" };

export async function updateProfile(
  userId: string,
  rawInput: UpdateProfileInput,
): Promise<UpdateProfileResult> {
  const input = updateProfileSchema.parse(rawInput);

  const [updated] = await db
    .update(user)
    .set({ name: input.name })
    .where(eq(user.id, userId))
    .returning({ name: user.name });

  if (!updated) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  return { ok: true, name: updated.name };
}
