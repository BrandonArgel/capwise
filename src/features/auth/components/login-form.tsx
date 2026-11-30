"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { AuthCardShell } from "@/features/auth/components/auth-card-shell";
import {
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

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm({ locale }: LoginFormProps) {
  const t = useTranslations("features.auth");
  const router = useRouter();
  const searchParams = useSearchParams();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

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

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function onSubmit(values: LoginFormValues) {
    clearRootError();

    try {
      const result = await signIn.email({
        email: values.email,
        password: values.password,
      });

      if (result?.error) {
        const errorKey = mapBetterAuthError(result.error.code);
        form.setError("root", {
          type: "server",
          message: t(`errors.${errorKey}`),
        });
        return;
      }

      toast.success(t("login.toastSuccess"));
      router.push("/dashboard");
      router.refresh();
    } catch {
      form.setError("root", {
        type: "server",
        message: t("errors.generic"),
      });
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
      onSocialError={(message) =>
        form.setError("root", { type: "manual", message })
      }
      topAlert={oauthAlert}
    >
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Controller
          control={form.control}
          name="email"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fields.emailLabel")}
              type="email"
              autoComplete="email"
              value={field.value}
              isInvalid={Boolean(fieldState.error)}
              isDisabled={isSubmitting}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearRootError();
              }}
              onBlur={field.onBlur}
            >
              <FieldLabel>{t("fields.emailLabel")}</FieldLabel>
              <InputGroup>
                <TextInput placeholder={t("fields.emailPlaceholder")} />
              </InputGroup>
              {fieldState.error ? (
                <FieldMessage>
                  {t(`errors.${toAuthFieldErrorKey(fieldState.error.message)}`)}
                </FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        <Controller
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fields.passwordLabel")}
              value={field.value}
              isInvalid={Boolean(fieldState.error)}
              isDisabled={isSubmitting}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearRootError();
              }}
              onBlur={field.onBlur}
            >
              <FieldLabel>{t("fields.passwordLabel")}</FieldLabel>
              <PasswordInput
                autoComplete="current-password"
                placeholder={t("fields.passwordPlaceholder")}
                isDisabled={isSubmitting}
              />
              {fieldState.error ? (
                <FieldMessage>
                  {t(`errors.${toAuthFieldErrorKey(fieldState.error.message)}`)}
                </FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        {rootErrorMessage ? (
          <FieldMessage>{rootErrorMessage}</FieldMessage>
        ) : null}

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
