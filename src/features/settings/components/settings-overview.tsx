"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTheme } from "@teispace/next-themes";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  CheckIcon,
  DownloadIcon,
  GlobeIcon,
  KeyRoundIcon,
  Link2Icon,
  LogOutIcon,
  MailIcon,
  MonitorIcon,
  MoonIcon,
  ShieldAlertIcon,
  SunIcon,
  Trash2Icon,
  UnlinkIcon,
  UserIcon,
  WalletIcon,
} from "lucide-react";
import { useRouter as useNextRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FacebookIcon, GoogleIcon } from "@/assets/icons/o-auth";
import {
  changePasswordSchema,
  isSupportedTwoDecimalCurrency,
  type SettingsCurrencyOptionDto,
  type SettingsOverviewDto,
  SUPPORTED_TWO_DECIMAL_CURRENCIES,
  updateProfileSchema,
} from "@/features/settings/schemas/settings-schema";
import {
  updateFinancialPreferencesAction,
  updateProfileAction,
} from "@/features/settings/server/actions";
import { getTodayUtcIsoDate } from "@/features/transactions/schemas/expense-schema";
import { authClient } from "@/shared/auth/auth-client";
import { LanguageCombobox } from "@/shared/components/language-combobox";
import { ACCENT_COLORS } from "@/shared/config/colors";
import { useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { useAccent } from "@/shared/providers/accent-provider";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { DayOfMonthPicker } from "@/shared/ui/day-of-month-picker";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { Label } from "@/shared/ui/label";
import { PasswordInput } from "@/shared/ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { Separator } from "@/shared/ui/separator";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

const THEME_OPTIONS = [
  { key: "light", icon: SunIcon },
  { key: "dark", icon: MoonIcon },
  { key: "system", icon: MonitorIcon },
] as const;

type LinkableSocialProvider = "google" | "facebook";

const SOCIAL_PROVIDERS: ReadonlyArray<{
  id: LinkableSocialProvider;
  icon: typeof GoogleIcon;
}> = [
  { id: "google", icon: GoogleIcon },
  { id: "facebook", icon: FacebookIcon },
];

interface SettingsOverviewProps {
  locale: Locale;
  overview: SettingsOverviewDto;
  currencyOptions: SettingsCurrencyOptionDto[];
}

type ProfileFormValues = z.infer<typeof updateProfileSchema>;

const preferencesFormSchema = z.object({
  baseCurrency: z.enum(SUPPORTED_TWO_DECIMAL_CURRENCIES),
  budgetCycleStartDay: z.number().int().min(1).max(31),
});

type PreferencesFormValues = z.infer<typeof preferencesFormSchema>;
type PasswordFormValues = z.infer<typeof changePasswordSchema>;

type PasswordErrorKey =
  | "current_password_required"
  | "new_password_min"
  | "new_password_max"
  | "confirm_password_required"
  | "passwords_mismatch"
  | "passwordChangeFailed";

const PASSWORD_ERROR_KEYS = new Set<PasswordErrorKey>([
  "current_password_required",
  "new_password_min",
  "new_password_max",
  "confirm_password_required",
  "passwords_mismatch",
]);

function resolvePasswordErrorKey(message?: string): PasswordErrorKey {
  if (message && PASSWORD_ERROR_KEYS.has(message as PasswordErrorKey)) {
    return message as PasswordErrorKey;
  }
  return "passwordChangeFailed";
}

export function SettingsOverview({
  locale,
  overview,
  currencyOptions,
}: SettingsOverviewProps) {
  const t = useTranslations("features.settings");
  const tMenu = useTranslations("common.navigation.userMenu");
  const tCommon = useTranslations("common");
  const nextRouter = useNextRouter();
  const searchParams = useSearchParams();
  const intlRouter = useRouter();
  const { theme, setTheme } = useTheme();
  const { color: accentColor, setColor: setAccentColor } = useAccent();

  const initialBaseCurrency = isSupportedTwoDecimalCurrency(
    overview.baseCurrency,
  )
    ? overview.baseCurrency
    : SUPPORTED_TWO_DECIMAL_CURRENCIES[0];

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: overview.name },
    mode: "onTouched",
  });

  const preferencesForm = useForm<PreferencesFormValues>({
    resolver: zodResolver(preferencesFormSchema),
    defaultValues: {
      baseCurrency: initialBaseCurrency,
      budgetCycleStartDay: overview.budgetCycleStartDay,
    },
    mode: "onChange",
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
    mode: "onTouched",
  });

  useEffect(() => {
    profileForm.reset({ name: overview.name });
  }, [overview.name, profileForm]);

  useEffect(() => {
    preferencesForm.reset({
      baseCurrency: initialBaseCurrency,
      budgetCycleStartDay: overview.budgetCycleStartDay,
    });
  }, [initialBaseCurrency, overview.budgetCycleStartDay, preferencesForm]);

  const watchedBaseCurrency =
    useWatch({
      control: preferencesForm.control,
      name: "baseCurrency",
    }) ?? initialBaseCurrency;

  const [isCurrencyConfirmOpen, setIsCurrencyConfirmOpen] = useState(false);
  const [isSavingPreferencesConfirm, setIsSavingPreferencesConfirm] =
    useState(false);

  const [isExporting, setIsExporting] = useState(false);

  const [isRevokeDialogOpen, setIsRevokeDialogOpen] = useState(false);
  const [isRevokingSessions, setIsRevokingSessions] = useState(false);

  const [connectingProvider, setConnectingProvider] =
    useState<LinkableSocialProvider | null>(null);
  const [providerToDisconnect, setProviderToDisconnect] = useState<{
    providerId: LinkableSocialProvider;
    accountId: string;
  } | null>(null);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const [isDeleteAccountDialogOpen, setIsDeleteAccountDialogOpen] =
    useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const isDeleteConfirmationValid =
    deleteConfirmInput.trim().toLowerCase() ===
    overview.email.trim().toLowerCase();

  const linkErrorCode = searchParams.get("error");
  const isLinkConflictError =
    linkErrorCode === "account_not_linked" ||
    linkErrorCode === "unable_to_link_account" ||
    linkErrorCode === "account_already_linked_to_different_user" ||
    linkErrorCode === "email_does_not_match";
  const isLastSignInMethod = overview.linkedProviders.length <= 1;

  const isSavingProfile = profileForm.formState.isSubmitting;
  const isSavingPreferences =
    preferencesForm.formState.isSubmitting || isSavingPreferencesConfirm;
  const isChangingPassword = passwordForm.formState.isSubmitting;
  const passwordRootError = passwordForm.formState.errors.root?.message;

  async function onProfileSubmit(values: ProfileFormValues) {
    try {
      const result = await updateProfileAction({ name: values.name.trim() });
      if (!result.ok) {
        toast.error(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.profileSaveFailed"),
        );
        return;
      }

      profileForm.reset({ name: result.data.name });
      toast.success(t("toast.profileSavedTitle"), {
        description: t("toast.profileSavedDescription"),
      });
      nextRouter.refresh();
    } catch {
      toast.error(t("errors.profileSaveFailed"));
    }
  }

  async function persistFinancialPreferences(values: PreferencesFormValues) {
    if (isSavingPreferencesConfirm) {
      return;
    }

    setIsSavingPreferencesConfirm(true);
    try {
      const result = await updateFinancialPreferencesAction({
        baseCurrency: values.baseCurrency,
        budgetCycleStartDay: values.budgetCycleStartDay,
      });

      if (!result.ok) {
        toast.error(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.preferencesSaveFailed"),
        );
        return;
      }

      preferencesForm.reset({
        baseCurrency: values.baseCurrency,
        budgetCycleStartDay: values.budgetCycleStartDay,
      });
      setIsCurrencyConfirmOpen(false);
      toast.success(t("toast.preferencesSavedTitle"), {
        description: t("toast.preferencesSavedDescription"),
      });
      nextRouter.refresh();
    } catch {
      toast.error(t("errors.preferencesSaveFailed"));
    } finally {
      setIsSavingPreferencesConfirm(false);
    }
  }

  async function onPreferencesSubmit(values: PreferencesFormValues) {
    if (
      overview.hasFinancialData &&
      values.baseCurrency !== overview.baseCurrency
    ) {
      setIsCurrencyConfirmOpen(true);
      return;
    }

    await persistFinancialPreferences(values);
  }

  async function handleExportData() {
    if (isExporting) {
      return;
    }

    setIsExporting(true);
    try {
      const response = await fetch("/api/v1/export", {
        method: "GET",
      });

      if (!response.ok) {
        toast.error(t("errors.exportFailed"));
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `capwise-export-${getTodayUtcIsoDate()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast.success(t("toast.exportSuccessTitle"), {
        description: t("toast.exportSuccessDescription"),
      });
    } catch {
      toast.error(t("errors.exportFailed"));
    } finally {
      setIsExporting(false);
    }
  }

  async function onChangePasswordSubmit(values: PasswordFormValues) {
    if (passwordForm.formState.errors.root) {
      passwordForm.clearErrors("root");
    }

    try {
      const result = await authClient.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        revokeOtherSessions: false,
      });

      if (result?.error) {
        passwordForm.setError("root", {
          type: "server",
          message: result.error.message || t("errors.passwordChangeFailed"),
        });
        return;
      }

      passwordForm.reset({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      toast.success(t("toast.passwordChangedTitle"), {
        description: t("toast.passwordChangedDescription"),
      });
    } catch {
      passwordForm.setError("root", {
        type: "server",
        message: t("errors.passwordChangeFailed"),
      });
    }
  }

  async function handleConfirmRevokeOtherSessions() {
    if (isRevokingSessions) {
      return;
    }

    setIsRevokingSessions(true);
    try {
      const result = await authClient.revokeOtherSessions();
      if (result?.error) {
        toast.error(t("errors.revokeSessionsFailed"));
        return;
      }

      setIsRevokeDialogOpen(false);
      toast.success(t("toast.sessionsRevokedTitle"), {
        description: t("toast.sessionsRevokedDescription"),
      });
    } catch {
      toast.error(t("errors.revokeSessionsFailed"));
    } finally {
      setIsRevokingSessions(false);
    }
  }

  async function handleConnectProvider(provider: LinkableSocialProvider) {
    if (connectingProvider !== null || isDisconnecting) {
      return;
    }

    setConnectingProvider(provider);
    try {
      const result = await authClient.linkSocial({
        provider,
        callbackURL: `/${locale}/settings`,
        errorCallbackURL: `/${locale}/settings`,
      });

      if (result?.error) {
        toast.error(t("connectedAccounts.errors.linkFailedDescription"));
        setConnectingProvider(null);
      }
    } catch {
      toast.error(t("connectedAccounts.errors.linkFailedDescription"));
      setConnectingProvider(null);
    }
  }

  async function handleConfirmDisconnect() {
    if (!providerToDisconnect || isDisconnecting) {
      return;
    }

    const { providerId, accountId } = providerToDisconnect;
    setIsDisconnecting(true);
    try {
      const result = await authClient.unlinkAccount({ accountId });

      if (result?.error) {
        const code = result.error.code;
        if (code === "FAILED_TO_UNLINK_LAST_ACCOUNT") {
          toast.error(t("connectedAccounts.lockoutNote"));
        } else if (
          code === "FRESH_SESSION_REQUIRED" ||
          code === "SESSION_EXPIRED"
        ) {
          toast.error(t("connectedAccounts.errors.freshSessionRequired"));
        } else {
          toast.error(t("connectedAccounts.errors.unlinkFailed"));
        }
        return;
      }

      setProviderToDisconnect(null);
      toast.success(t("connectedAccounts.toast.disconnectedTitle"), {
        description: t("connectedAccounts.toast.disconnectedDescription", {
          provider: t(`connectedAccounts.providers.${providerId}`),
        }),
      });
      nextRouter.refresh();
    } catch {
      toast.error(t("connectedAccounts.errors.unlinkFailed"));
    } finally {
      setIsDisconnecting(false);
    }
  }

  async function handleConfirmDeleteAccount() {
    if (!isDeleteConfirmationValid || isDeletingAccount) {
      return;
    }

    setIsDeletingAccount(true);
    try {
      const response = await fetch("/api/v1/settings/account", {
        method: "DELETE",
      });

      if (!response.ok) {
        toast.error(t("dangerZone.errors.deleteFailed"));
        return;
      }

      setIsDeleteAccountDialogOpen(false);
      setDeleteConfirmInput("");
      toast.success(t("dangerZone.toast.deletedTitle"), {
        description: t("dangerZone.toast.deletedDescription"),
      });
      intlRouter.replace("/");
      nextRouter.refresh();
    } catch {
      toast.error(t("dangerZone.errors.deleteFailed"));
    } finally {
      setIsDeletingAccount(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-1 text-start">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("header.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("header.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="flex h-full flex-col gap-4">
          <CardHeader className="text-start">
            <div className="flex items-center gap-2">
              <UserIcon
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <CardTitle className="text-lg">{t("profile.title")}</CardTitle>
            </div>
            <CardDescription>{t("profile.description")}</CardDescription>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col gap-4 text-start">
            <form
              onSubmit={profileForm.handleSubmit(onProfileSubmit)}
              className="flex flex-1 flex-col gap-4"
              noValidate
            >
              <Controller
                control={profileForm.control}
                name="name"
                render={({ field, fieldState }) => (
                  <TextField
                    name={field.name}
                    aria-label={t("profile.fields.name")}
                    value={field.value}
                    isRequired
                    isDisabled={isSavingProfile}
                    isInvalid={Boolean(fieldState.error)}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  >
                    <FieldLabel>{t("profile.fields.name")}</FieldLabel>
                    <TextInput
                      placeholder={t("profile.placeholders.name")}
                      maxLength={80}
                    />
                    {fieldState.error?.message ? (
                      <FieldMessage>
                        {t(
                          `errors.${fieldState.error.message === "name_too_long" ? "name_too_long" : "name_required"}`,
                        )}
                      </FieldMessage>
                    ) : null}
                  </TextField>
                )}
              />

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {t("profile.fields.email")}
                  </span>
                  {overview.emailVerified ? (
                    <Badge variant="secondary" className="gap-1">
                      <CheckCircle2Icon
                        className="size-3 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>{t("profile.verifiedBadge")}</span>
                    </Badge>
                  ) : null}
                </div>
                <div className="rounded-lg border border-input bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                  {overview.email}
                </div>
                <FieldDescription>{t("profile.emailHint")}</FieldDescription>
              </div>

              <div className="mt-auto flex justify-end pt-2">
                <Button
                  type="submit"
                  isDisabled={isSavingProfile || !profileForm.formState.isDirty}
                >
                  {isSavingProfile
                    ? t("actions.saving")
                    : tCommon("actions.save")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col gap-4">
          <CardHeader className="text-start">
            <div className="flex items-center gap-2">
              <WalletIcon
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <CardTitle className="text-lg">{t("financial.title")}</CardTitle>
            </div>
            <CardDescription>{t("financial.description")}</CardDescription>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col gap-4 text-start">
            <form
              onSubmit={preferencesForm.handleSubmit(onPreferencesSubmit)}
              className="flex flex-1 flex-col gap-4"
              noValidate
            >
              <Controller
                control={preferencesForm.control}
                name="baseCurrency"
                render={({ field }) => (
                  <div className="flex flex-col gap-1.5">
                    <Select
                      aria-label={t("financial.fields.baseCurrency")}
                      value={field.value}
                      isDisabled={isSavingPreferences}
                      className="flex w-full flex-col gap-1.5"
                      onChange={(nextKey) => {
                        if (
                          typeof nextKey === "string" &&
                          isSupportedTwoDecimalCurrency(nextKey)
                        ) {
                          field.onChange(nextKey);
                        }
                      }}
                    >
                      <FieldLabel>
                        {t("financial.fields.baseCurrency")}
                      </FieldLabel>
                      <SelectTrigger className="h-10 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {currencyOptions.map((option) => (
                          <SelectItem
                            key={option.code}
                            id={option.code}
                            textValue={`${option.code} ${option.label}`}
                          >
                            <span className="font-mono font-semibold">
                              {option.code}
                            </span>
                            <span className="truncate text-muted-foreground">
                              {option.label} ({option.symbol})
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldDescription>
                      {t("financial.baseCurrencyHint")}
                    </FieldDescription>
                  </div>
                )}
              />

              <Controller
                control={preferencesForm.control}
                name="budgetCycleStartDay"
                render={({ field }) => (
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel>
                      {t("financial.fields.budgetCycleStartDay")}
                    </FieldLabel>
                    <DayOfMonthPicker
                      value={field.value}
                      onChange={(nextDay) => {
                        if (nextDay !== null) {
                          field.onChange(nextDay);
                        }
                      }}
                      ariaLabel={t("financial.fields.budgetCycleStartDay")}
                      isDisabled={isSavingPreferences}
                    />
                    <FieldDescription>
                      {t("financial.cycleDayHint")}
                    </FieldDescription>
                  </div>
                )}
              />

              <div className="mt-auto flex justify-end pt-2">
                <Button
                  type="submit"
                  isDisabled={
                    isSavingPreferences || !preferencesForm.formState.isDirty
                  }
                >
                  {isSavingPreferences
                    ? t("actions.saving")
                    : tCommon("actions.save")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col gap-4">
          <CardHeader className="text-start">
            <div className="flex items-center gap-2">
              <GlobeIcon
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <CardTitle className="text-lg">{t("appearance.title")}</CardTitle>
            </div>
            <CardDescription>{t("appearance.description")}</CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-5 text-start">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">
                {tMenu("theme")}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const isSelected = (theme ?? "system") === option.key;
                  return (
                    <Button
                      key={option.key}
                      type="button"
                      variant={isSelected ? "default" : "outline"}
                      size="sm"
                      className="justify-center gap-2"
                      onPress={() => setTheme(option.key)}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      <span>{tMenu(`themes.${option.key}`)}</span>
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">
                {tMenu("accentColor")}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_COLORS.map((swatch) => {
                  const isSelected = accentColor === swatch.key;
                  return (
                    <Button
                      key={swatch.key}
                      type="button"
                      variant={isSelected ? "secondary" : "outline"}
                      size="sm"
                      className="gap-2"
                      onPress={() => setAccentColor(swatch.key)}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-3 shrink-0 rounded-full",
                          swatch.previewClass,
                        )}
                      />
                      <span>{tMenu(`accents.${swatch.key}`)}</span>
                      {isSelected ? (
                        <CheckIcon className="size-3.5" aria-hidden="true" />
                      ) : null}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">
                {tMenu("language")}
              </span>
              <LanguageCombobox
                locale={locale}
                ariaLabel={tMenu("language")}
                className="w-full sm:max-w-xs"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="flex h-full flex-col gap-4">
          <CardHeader className="text-start">
            <div className="flex items-center gap-2">
              <ShieldAlertIcon
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <CardTitle className="text-lg">
                {t("dataSecurity.title")}
              </CardTitle>
            </div>
            <CardDescription>{t("dataSecurity.description")}</CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-5 text-start">
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/20 p-4 sm:flex-row sm:items-center">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-foreground">
                  {t("dataSecurity.export.title")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("dataSecurity.export.description")}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="shrink-0 gap-2 self-start sm:self-auto"
                isDisabled={isExporting}
                onPress={handleExportData}
              >
                <DownloadIcon className="size-4" aria-hidden="true" />
                <span>
                  {isExporting
                    ? t("dataSecurity.export.downloading")
                    : t("dataSecurity.export.button")}
                </span>
              </Button>
            </div>

            {overview.hasPasswordAccount ? (
              <>
                <Separator />
                <form
                  onSubmit={passwordForm.handleSubmit(onChangePasswordSubmit)}
                  className="flex flex-col gap-3"
                  noValidate
                >
                  <div className="flex items-center gap-2">
                    <KeyRoundIcon
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-foreground">
                      {t("dataSecurity.password.title")}
                    </h3>
                  </div>

                  <Controller
                    control={passwordForm.control}
                    name="currentPassword"
                    render={({ field, fieldState }) => (
                      <TextField
                        name={field.name}
                        aria-label={t("dataSecurity.password.current")}
                        value={field.value}
                        isRequired
                        isDisabled={isChangingPassword}
                        isInvalid={Boolean(fieldState.error)}
                        onChange={(val) => {
                          field.onChange(val);
                          if (passwordForm.formState.errors.root) {
                            passwordForm.clearErrors("root");
                          }
                        }}
                        onBlur={field.onBlur}
                      >
                        <FieldLabel>
                          {t("dataSecurity.password.current")}
                        </FieldLabel>
                        <PasswordInput
                          autoComplete="current-password"
                          isDisabled={isChangingPassword}
                        />
                        {fieldState.error ? (
                          <FieldMessage>
                            {t(
                              `errors.${resolvePasswordErrorKey(fieldState.error.message)}`,
                            )}
                          </FieldMessage>
                        ) : null}
                      </TextField>
                    )}
                  />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Controller
                      control={passwordForm.control}
                      name="newPassword"
                      render={({ field, fieldState }) => (
                        <TextField
                          name={field.name}
                          aria-label={t("dataSecurity.password.new")}
                          value={field.value}
                          isRequired
                          isDisabled={isChangingPassword}
                          isInvalid={Boolean(fieldState.error)}
                          onChange={(val) => {
                            field.onChange(val);
                            if (passwordForm.formState.errors.root) {
                              passwordForm.clearErrors("root");
                            }
                            if (
                              passwordForm.getValues("confirmPassword").length >
                              0
                            ) {
                              void passwordForm.trigger("confirmPassword");
                            }
                          }}
                          onBlur={field.onBlur}
                        >
                          <FieldLabel>
                            {t("dataSecurity.password.new")}
                          </FieldLabel>
                          <PasswordInput
                            autoComplete="new-password"
                            isDisabled={isChangingPassword}
                          />
                          {fieldState.error ? (
                            <FieldMessage>
                              {t(
                                `errors.${resolvePasswordErrorKey(fieldState.error.message)}`,
                              )}
                            </FieldMessage>
                          ) : null}
                        </TextField>
                      )}
                    />

                    <Controller
                      control={passwordForm.control}
                      name="confirmPassword"
                      render={({ field, fieldState }) => (
                        <TextField
                          name={field.name}
                          aria-label={t("dataSecurity.password.confirm")}
                          value={field.value}
                          isRequired
                          isDisabled={isChangingPassword}
                          isInvalid={Boolean(fieldState.error)}
                          onChange={(val) => {
                            field.onChange(val);
                            if (passwordForm.formState.errors.root) {
                              passwordForm.clearErrors("root");
                            }
                          }}
                          onBlur={field.onBlur}
                        >
                          <FieldLabel>
                            {t("dataSecurity.password.confirm")}
                          </FieldLabel>
                          <PasswordInput
                            autoComplete="new-password"
                            isDisabled={isChangingPassword}
                          />
                          {fieldState.error ? (
                            <FieldMessage>
                              {t(
                                `errors.${resolvePasswordErrorKey(fieldState.error.message)}`,
                              )}
                            </FieldMessage>
                          ) : null}
                        </TextField>
                      )}
                    />
                  </div>

                  {passwordRootError ? (
                    <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {passwordRootError}
                    </p>
                  ) : null}

                  <div className="flex justify-end pt-1">
                    <Button
                      type="submit"
                      variant="outline"
                      isDisabled={isChangingPassword}
                    >
                      {isChangingPassword
                        ? t("dataSecurity.password.updating")
                        : t("dataSecurity.password.submit")}
                    </Button>
                  </div>
                </form>
              </>
            ) : null}

            <Separator />

            <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/20 p-4">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-foreground">
                  {t("dataSecurity.sessions.title")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("dataSecurity.sessions.description")}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="shrink-0 gap-2 self-start text-destructive hover:text-destructive sm:self-auto"
                isDisabled={isRevokingSessions}
                onPress={() => setIsRevokeDialogOpen(true)}
              >
                <LogOutIcon className="size-4" aria-hidden="true" />
                <span>{t("dataSecurity.sessions.button")}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col gap-4 lg:col-span-2">
          <CardHeader className="text-start">
            <div className="flex items-center gap-2">
              <Link2Icon
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <CardTitle className="text-lg">
                {t("connectedAccounts.title")}
              </CardTitle>
            </div>
            <CardDescription>
              {t("connectedAccounts.description")}
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4 text-start">
            {linkErrorCode ? (
              <Alert variant="destructive" className="text-start">
                <AlertCircleIcon aria-hidden="true" />
                <AlertTitle>
                  {isLinkConflictError
                    ? t("connectedAccounts.errors.linkConflictTitle")
                    : t("connectedAccounts.errors.linkFailedTitle")}
                </AlertTitle>
                <AlertDescription>
                  {isLinkConflictError
                    ? t("connectedAccounts.errors.linkConflictDescription")
                    : t("connectedAccounts.errors.linkFailedDescription")}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {overview.hasPasswordAccount ? (
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/20 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
                        <MailIcon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {t("connectedAccounts.providers.credential")}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {overview.email}
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="shrink-0">
                      {t("connectedAccounts.status.connected")}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("connectedAccounts.credentialDescription")}
                  </p>
                </div>
              ) : null}

              {SOCIAL_PROVIDERS.map((provider) => {
                const Icon = provider.icon;
                const linkedAccount = overview.linkedAccounts.find(
                  (entry) => entry.providerId === provider.id,
                );
                const isConnected = Boolean(linkedAccount);
                const isThisConnecting = connectingProvider === provider.id;

                return (
                  <div
                    key={provider.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/20 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground">
                          <Icon aria-hidden="true" />
                        </span>
                        <p className="text-sm font-medium text-foreground">
                          {t(`connectedAccounts.providers.${provider.id}`)}
                        </p>
                      </div>
                      <Badge
                        variant={isConnected ? "secondary" : "outline"}
                        className="shrink-0"
                      >
                        {isConnected
                          ? t("connectedAccounts.status.connected")
                          : t("connectedAccounts.status.notConnected")}
                      </Badge>
                    </div>

                    <div className="flex justify-end">
                      {isConnected && linkedAccount ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="gap-1.5 text-destructive hover:text-destructive"
                          isDisabled={
                            isLastSignInMethod ||
                            connectingProvider !== null ||
                            isDisconnecting
                          }
                          onPress={() =>
                            setProviderToDisconnect({
                              providerId: provider.id,
                              accountId: linkedAccount.id,
                            })
                          }
                        >
                          <UnlinkIcon className="size-3.5" aria-hidden="true" />
                          <span>
                            {t("connectedAccounts.actions.disconnect")}
                          </span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          isDisabled={
                            connectingProvider !== null || isDisconnecting
                          }
                          onPress={() => handleConnectProvider(provider.id)}
                        >
                          {isThisConnecting
                            ? t("connectedAccounts.actions.connecting")
                            : t("connectedAccounts.actions.connect")}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {isLastSignInMethod ? (
              <p className="text-xs text-muted-foreground">
                {t("connectedAccounts.lockoutNote")}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="flex flex-col gap-4 border-destructive/40 lg:col-span-2">
          <CardHeader className="text-start">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon
                className="size-4 text-destructive"
                aria-hidden="true"
              />
              <CardTitle className="text-lg text-destructive">
                {t("dangerZone.title")}
              </CardTitle>
            </div>
            <CardDescription>{t("dangerZone.description")}</CardDescription>
          </CardHeader>

          <CardContent className="text-start">
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-foreground">
                  {t("dangerZone.deleteTitle")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("dangerZone.deleteDescription")}
                </p>
              </div>
              <Button
                type="button"
                variant="destructive"
                className="shrink-0 gap-2 self-start sm:self-auto"
                isDisabled={isDeletingAccount}
                onPress={() => {
                  setDeleteConfirmInput("");
                  setIsDeleteAccountDialogOpen(true);
                }}
              >
                <Trash2Icon className="size-4" aria-hidden="true" />
                <span>{t("dangerZone.deleteButton")}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <AlertDialog
        isOpen={isCurrencyConfirmOpen}
        isKeyboardDismissDisabled={isSavingPreferences}
        onOpenChange={(open) => {
          if (!open && !isSavingPreferences) {
            setIsCurrencyConfirmOpen(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>
              {t("currencyConfirmDialog.title", {
                currency: watchedBaseCurrency,
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("currencyConfirmDialog.description", {
                from: overview.baseCurrency,
                to: watchedBaseCurrency,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="list-disc space-y-1.5 ps-5 text-start text-xs text-muted-foreground">
            <li>
              {t("currencyConfirmDialog.bulletActivePeriod", {
                currency: watchedBaseCurrency,
              })}
            </li>
            <li>{t("currencyConfirmDialog.bulletNoConversion")}</li>
            <li>
              {t("currencyConfirmDialog.bulletAccountCurrency", {
                currency: watchedBaseCurrency,
              })}
            </li>
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isSavingPreferences}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              isDisabled={isSavingPreferences}
              onPress={() =>
                void persistFinancialPreferences(preferencesForm.getValues())
              }
            >
              {isSavingPreferences
                ? t("actions.saving")
                : t("currencyConfirmDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isOpen={isRevokeDialogOpen}
        isKeyboardDismissDisabled={isRevokingSessions}
        onOpenChange={(open) => {
          if (!open && !isRevokingSessions) {
            setIsRevokeDialogOpen(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>
              {t("revokeSessionsDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("revokeSessionsDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isRevokingSessions}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isRevokingSessions}
              onPress={handleConfirmRevokeOtherSessions}
            >
              {isRevokingSessions
                ? t("revokeSessionsDialog.confirming")
                : t("revokeSessionsDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isOpen={providerToDisconnect !== null}
        isKeyboardDismissDisabled={isDisconnecting}
        onOpenChange={(open) => {
          if (!open && !isDisconnecting) {
            setProviderToDisconnect(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>
              {providerToDisconnect
                ? t("connectedAccounts.disconnectDialog.title", {
                    provider: t(
                      `connectedAccounts.providers.${providerToDisconnect.providerId}`,
                    ),
                  })
                : ""}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {providerToDisconnect
                ? t("connectedAccounts.disconnectDialog.description", {
                    provider: t(
                      `connectedAccounts.providers.${providerToDisconnect.providerId}`,
                    ),
                  })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDisconnecting}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isDisconnecting}
              onPress={handleConfirmDisconnect}
            >
              {isDisconnecting
                ? t("connectedAccounts.disconnectDialog.confirming")
                : t("connectedAccounts.disconnectDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isOpen={isDeleteAccountDialogOpen}
        isKeyboardDismissDisabled={isDeletingAccount}
        onOpenChange={(open) => {
          if (!open && !isDeletingAccount) {
            setIsDeleteAccountDialogOpen(false);
            setDeleteConfirmInput("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{t("dangerZone.dialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("dangerZone.dialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="flex flex-col gap-3 text-start">
            <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
              {t("dangerZone.dialog.backupReminder")}
            </p>

            <TextField
              name="deleteAccountConfirm"
              aria-label={t("dangerZone.dialog.confirmLabel")}
              value={deleteConfirmInput}
              isDisabled={isDeletingAccount}
              onChange={setDeleteConfirmInput}
            >
              <Label>{t("dangerZone.dialog.confirmLabel")}</Label>
              <InputGroup>
                <TextInput
                  placeholder={overview.email}
                  autoComplete="off"
                  dir="ltr"
                />
              </InputGroup>
              <FieldDescription>
                {t("dangerZone.dialog.confirmHint", { email: overview.email })}
              </FieldDescription>
            </TextField>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDeletingAccount}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={!isDeleteConfirmationValid || isDeletingAccount}
              onPress={handleConfirmDeleteAccount}
            >
              {isDeletingAccount
                ? t("dangerZone.dialog.confirming")
                : t("dangerZone.dialog.confirmButton")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
