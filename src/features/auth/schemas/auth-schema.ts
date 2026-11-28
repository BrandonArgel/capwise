import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: "invalid_email" })),
  password: z.string().min(1, { error: "password_required" }),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { error: "name_too_short" })
      .max(80, { error: "name_too_long" }),
    email: z
      .string()
      .trim()
      .pipe(z.email({ error: "invalid_email" })),
    password: z
      .string()
      .min(8, { error: "password_too_short" })
      .max(128, { error: "password_too_long" }),
    confirmPassword: z.string().min(8, { error: "password_too_short" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwordsDoNotMatch",
    path: ["confirmPassword"],
  });

export type AuthErrorKey =
  | "name_too_short"
  | "name_too_long"
  | "invalid_email"
  | "password_required"
  | "password_too_short"
  | "password_too_long"
  | "passwordsDoNotMatch"
  | "invalid_credentials"
  | "user_already_exists"
  | "social_failed"
  | "generic";

const ZOD_ERROR_KEYS = new Set<AuthErrorKey>([
  "name_too_short",
  "name_too_long",
  "invalid_email",
  "password_required",
  "password_too_short",
  "password_too_long",
  "passwordsDoNotMatch",
]);

export function toAuthFieldErrorKey(message: string | undefined): AuthErrorKey {
  if (message && ZOD_ERROR_KEYS.has(message as AuthErrorKey)) {
    return message as AuthErrorKey;
  }
  return "generic";
}

const BETTER_AUTH_ERROR_MAP: Record<string, AuthErrorKey> = {
  INVALID_EMAIL_OR_PASSWORD: "invalid_credentials",
  USER_NOT_FOUND: "invalid_credentials",
  INVALID_EMAIL: "invalid_email",
  INVALID_PASSWORD: "invalid_credentials",
  USER_ALREADY_EXISTS: "user_already_exists",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "user_already_exists",
  PASSWORD_TOO_SHORT: "password_too_short",
  PASSWORD_TOO_LONG: "password_too_long",
};

export function mapBetterAuthError(code?: string): AuthErrorKey {
  if (!code) {
    return "generic";
  }
  return BETTER_AUTH_ERROR_MAP[code] ?? "generic";
}
