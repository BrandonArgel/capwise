"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { AuthCardShell } from "@/features/auth/components/auth-card-shell";
import {
  mapBetterAuthError,
  registerSchema,
  toAuthFieldErrorKey,
} from "@/features/auth/schemas/auth-schema";
import { signUp } from "@/shared/auth/auth-client";
import { Link, useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { Button } from "@/shared/ui/button";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { PasswordInput } from "@/shared/ui/password-input";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface RegisterFormProps {
  locale: Locale;
}

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterForm({ locale }: RegisterFormProps) {
  const t = useTranslations("features.auth");
  const router = useRouter();

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    mode: "onChange",
  });

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function onSubmit(values: RegisterFormValues) {
    clearRootError();

    try {
      const result = await signUp.email({
        name: values.name,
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

      toast.success(t("register.toastSuccess"));
      router.push("/onboarding");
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
      badge={t("register.badge")}
      title={t("register.title")}
      subtitle={t("register.subtitle")}
      footerPrompt={t("register.hasAccount")}
      footerLinkLabel={t("register.loginLink")}
      footerHref="/login"
      isBusy={isSubmitting}
      onSocialError={(message) =>
        form.setError("root", { type: "manual", message })
      }
    >
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fields.nameLabel")}
              type="text"
              autoComplete="name"
              value={field.value}
              isInvalid={Boolean(fieldState.error)}
              isDisabled={isSubmitting}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearRootError();
              }}
              onBlur={field.onBlur}
            >
              <FieldLabel>{t("fields.nameLabel")}</FieldLabel>
              <InputGroup>
                <TextInput placeholder={t("fields.namePlaceholder")} />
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
                if (form.getValues("confirmPassword").length > 0) {
                  void form.trigger("confirmPassword");
                }
              }}
              onBlur={field.onBlur}
            >
              <FieldLabel>{t("fields.passwordLabel")}</FieldLabel>
              <PasswordInput
                autoComplete="new-password"
                placeholder={t("fields.passwordPlaceholder")}
                isDisabled={isSubmitting}
              />
              <FieldDescription>{t("fields.passwordHint")}</FieldDescription>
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
          name="confirmPassword"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fields.confirmPasswordLabel")}
              value={field.value}
              isInvalid={Boolean(fieldState.error)}
              isDisabled={isSubmitting}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearRootError();
              }}
              onBlur={field.onBlur}
            >
              <FieldLabel>{t("fields.confirmPasswordLabel")}</FieldLabel>
              <PasswordInput
                autoComplete="new-password"
                placeholder={t("fields.confirmPasswordPlaceholder")}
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
          isDisabled={isSubmitting || !form.formState.isValid}
        >
          {isSubmitting
            ? t("register.actions.submitting")
            : t("register.actions.submit")}
        </Button>

        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          {t.rich("register.legalNotice", {
            terms: (chunks) => (
              <Link
                href="/terms"
                className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
              >
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link
                href="/privacy"
                className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      </form>
    </AuthCardShell>
  );
}
