"use client";

import { AlertCircleIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { AuthCardShell } from "@/features/auth/components/auth-card-shell";
import {
  type AuthErrorKey,
  loginSchema,
  mapBetterAuthError,
  toAuthFieldErrorKey,
} from "@/features/auth/schemas/auth-schema";
import { signIn } from "@/shared/auth/auth-client";
import { useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { FieldLabel, FieldMessage } from "@/shared/ui/field";
import { PasswordInput } from "@/shared/ui/password-input";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface LoginFormProps {
  locale: Locale;
}

interface LoginFieldErrors {
  email?: AuthErrorKey;
  password?: AuthErrorKey;
}

export function LoginForm({ locale }: LoginFormProps) {
  const t = useTranslations("features.auth");
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const oauthErrorCode = searchParams.get("error");
  const isAccountLinkError =
    oauthErrorCode === "account_not_linked" ||
    oauthErrorCode === "unable_to_link_account" ||
    oauthErrorCode === "account_already_linked_to_different_user";

  const oauthAlert = oauthErrorCode ? (
    <Alert variant="destructive" className="text-start">
      <AlertCircleIcon aria-hidden="true" />
      <AlertTitle>
        {isAccountLinkError
          ? t("errors.accountNotLinkedTitle")
          : t("errors.oauthErrorTitle")}
      </AlertTitle>
      <AlertDescription>
        {isAccountLinkError
          ? t("errors.accountNotLinked")
          : t("errors.social_failed")}
      </AlertDescription>
    </Alert>
  ) : null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: LoginFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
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
      const result = await signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result?.error) {
        const errorKey = mapBetterAuthError(result.error.code);
        setFormError(t(`errors.${errorKey}`));
        return;
      }

      toast.success(t("login.toastSuccess"));
      router.push("/dashboard");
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
      badge={t("login.badge")}
      title={t("login.title")}
      subtitle={t("login.subtitle")}
      footerPrompt={t("login.noAccount")}
      footerLinkLabel={t("login.registerLink")}
      footerHref="/register"
      isBusy={isSubmitting}
      onSocialError={(message) => setFormError(message)}
      topAlert={oauthAlert}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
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
          <PasswordInput
            autoComplete="current-password"
            placeholder={t("fields.passwordPlaceholder")}
            isDisabled={isSubmitting}
          />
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
            ? t("login.actions.submitting")
            : t("login.actions.submit")}
        </Button>
      </form>
    </AuthCardShell>
  );
}
