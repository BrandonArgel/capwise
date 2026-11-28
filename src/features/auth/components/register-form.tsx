"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { AuthCardShell } from "@/features/auth/components/auth-card-shell";
import {
  type AuthErrorKey,
  mapBetterAuthError,
  registerSchema,
  toAuthFieldErrorKey,
} from "@/features/auth/schemas/auth-schema";
import { signUp } from "@/shared/auth/auth-client";
import { useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { Button } from "@/shared/ui/button";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface RegisterFormProps {
  locale: Locale;
}

interface RegisterFieldErrors {
  name?: AuthErrorKey;
  email?: AuthErrorKey;
  password?: AuthErrorKey;
}

export function RegisterForm({ locale }: RegisterFormProps) {
  const t = useTranslations("features.auth");
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError(null);
    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      const nextErrors: RegisterFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "name" && !nextErrors.name) {
          nextErrors.name = toAuthFieldErrorKey(issue.message);
        }
        if (field === "email" && !nextErrors.email) {
          nextErrors.email = toAuthFieldErrorKey(issue.message);
        }
        if (field === "password" && !nextErrors.password) {
          nextErrors.password = toAuthFieldErrorKey(issue.message);
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const result = await signUp.email({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result?.error) {
        const errorKey = mapBetterAuthError(result.error.code);
        setFormError(t(`errors.${errorKey}`));
        return;
      }

      toast.success(t("register.toastSuccess"));
      router.push("/onboarding");
      router.refresh();
    } catch {
      setFormError(t("errors.generic"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthCardShell
      locale={locale}
      badge={t("register.badge")}
      title={t("register.title")}
      subtitle={t("register.subtitle")}
      footerPrompt={t("register.hasAccount")}
      footerLinkLabel={t("register.loginLink")}
      footerHref="/login"
      isBusy={isSubmitting}
      onSocialError={(message) => setFormError(message)}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <TextField
          name="name"
          aria-label={t("fields.nameLabel")}
          type="text"
          autoComplete="name"
          value={name}
          isInvalid={Boolean(fieldErrors.name)}
          isDisabled={isSubmitting}
          onChange={(nextValue) => {
            setName(nextValue);
            setFieldErrors((prev) => ({ ...prev, name: undefined }));
            setFormError(null);
          }}
        >
          <FieldLabel>{t("fields.nameLabel")}</FieldLabel>
          <InputGroup>
            <TextInput placeholder={t("fields.namePlaceholder")} />
          </InputGroup>
          {fieldErrors.name ? (
            <FieldMessage>{t(`errors.${fieldErrors.name}`)}</FieldMessage>
          ) : null}
        </TextField>

        <TextField
          name="email"
          aria-label={t("fields.emailLabel")}
          type="email"
          autoComplete="email"
          value={email}
          isInvalid={Boolean(fieldErrors.email)}
          isDisabled={isSubmitting}
          onChange={(nextValue) => {
            setEmail(nextValue);
            setFieldErrors((prev) => ({ ...prev, email: undefined }));
            setFormError(null);
          }}
        >
          <FieldLabel>{t("fields.emailLabel")}</FieldLabel>
          <InputGroup>
            <TextInput placeholder={t("fields.emailPlaceholder")} />
          </InputGroup>
          {fieldErrors.email ? (
            <FieldMessage>{t(`errors.${fieldErrors.email}`)}</FieldMessage>
          ) : null}
        </TextField>

        <TextField
          name="password"
          aria-label={t("fields.passwordLabel")}
          type="password"
          autoComplete="new-password"
          value={password}
          isInvalid={Boolean(fieldErrors.password)}
          isDisabled={isSubmitting}
          onChange={(nextValue) => {
            setPassword(nextValue);
            setFieldErrors((prev) => ({ ...prev, password: undefined }));
            setFormError(null);
          }}
        >
          <FieldLabel>{t("fields.passwordLabel")}</FieldLabel>
          <InputGroup>
            <TextInput placeholder={t("fields.passwordPlaceholder")} />
          </InputGroup>
          <FieldDescription>{t("fields.passwordHint")}</FieldDescription>
          {fieldErrors.password ? (
            <FieldMessage>{t(`errors.${fieldErrors.password}`)}</FieldMessage>
          ) : null}
        </TextField>

        {formError ? <FieldMessage>{formError}</FieldMessage> : null}

        <Button
          type="submit"
          size="lg"
          className="mt-1 h-10 w-full"
          isDisabled={isSubmitting}
        >
          {isSubmitting
            ? t("register.actions.submitting")
            : t("register.actions.submit")}
        </Button>
      </form>
    </AuthCardShell>
  );
}
