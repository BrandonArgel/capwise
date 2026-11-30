"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  BanknoteIcon,
  CheckIcon,
  CreditCardIcon,
  LandmarkIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import {
  ACCOUNT_TYPES,
  type AccountDto,
  type AccountType,
  isSupportedAccountCurrencyCode,
  SUPPORTED_ACCOUNT_CURRENCY_CODES,
} from "@/features/accounts/schemas/account-schema";
import {
  createAccountAction,
  updateAccountAction,
} from "@/features/accounts/server/actions";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
  ACCENT_COLORS,
  type AccentColor,
  isAccentColor,
} from "@/shared/config/colors";
import {
  type CurrencyCode,
  type CurrencyMinorUnits,
  formatMinorUnitsAsCurrency,
  formatMinorUnitsForInput,
  getCurrencyMinorUnits,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { resolveMoneyParseErrorMessage } from "@/shared/i18n/money-error-message";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { DayOfMonthPicker } from "@/shared/ui/day-of-month-picker";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { Radio, RadioGroup } from "@/shared/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

export interface CurrencySelectOption {
  code: CurrencyCode;
  label: string;
  symbol: string;
  minorUnits: CurrencyMinorUnits;
}

interface AccountFormDialogProps {
  locale: Locale;
  baseCurrency: CurrencyCode;
  currencyOptions: CurrencySelectOption[];
  isOpen: boolean;
  initialType: AccountType;
  editingAccount: AccountDto | null;
  onOpenChange: (open: boolean) => void;
}

interface AccountFormValues {
  type: AccountType;
  name: string;
  currencyCode: CurrencyCode;
  color: AccentColor | null;
  initialBalance: string;
  creditLimit: string;
  closingDay: number | null;
  dueDay: number | null;
}

const ACCOUNT_TYPE_ICONS: Record<AccountType, typeof BanknoteIcon> = {
  cash: BanknoteIcon,
  debit: LandmarkIcon,
  credit_card: CreditCardIcon,
};

function buildInitialAccountValues(
  editingAccount: AccountDto | null,
  initialType: AccountType,
  baseCurrency: CurrencyCode,
  locale: Locale,
): AccountFormValues {
  if (editingAccount) {
    const editMinorUnits = getCurrencyMinorUnits(editingAccount.currencyCode);
    return {
      type: editingAccount.type,
      name: editingAccount.name,
      currencyCode: editingAccount.currencyCode,
      color: editingAccount.color,
      initialBalance: "",
      creditLimit:
        editingAccount.creditLimitMinorUnits !== null
          ? formatMinorUnitsForInput(
              editingAccount.creditLimitMinorUnits,
              editMinorUnits,
              locale,
            )
          : "",
      closingDay: editingAccount.closingDay,
      dueDay: editingAccount.dueDay,
    };
  }

  return {
    type: initialType,
    name: "",
    currencyCode: baseCurrency,
    color: null,
    initialBalance: "",
    creditLimit: "",
    closingDay: null,
    dueDay: null,
  };
}

export function AccountFormDialog({
  locale,
  baseCurrency,
  currencyOptions,
  isOpen,
  initialType,
  editingAccount,
  onOpenChange,
}: AccountFormDialogProps) {
  const t = useTranslations("features.accounts");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const isEditing = editingAccount !== null;
  const currencyByCode = useMemo(
    () =>
      new Map<CurrencyCode, CurrencySelectOption>(
        currencyOptions.map((option) => [option.code, option]),
      ),
    [currencyOptions],
  );

  const resolveMoneyError = useCallback(
    (
      error: Parameters<typeof resolveMoneyParseErrorMessage>[0],
      targetCurrency: CurrencyCode,
    ): string => {
      const option = currencyByCode.get(targetCurrency);
      const targetMinorUnits: CurrencyMinorUnits =
        option?.minorUnits ?? getCurrencyMinorUnits(targetCurrency);
      const example = formatMinorUnitsForInput(
        getSampleMonthlyIncomeMinorUnits(targetCurrency, targetMinorUnits),
        targetMinorUnits,
        locale,
      );
      return resolveMoneyParseErrorMessage(error, tMoney, {
        currencyCode: targetCurrency,
        minorUnits: targetMinorUnits,
        sampleExample: example,
      });
    },
    [currencyByCode, locale, tMoney],
  );

  const formSchema = useMemo(
    () =>
      z
        .object({
          type: z.enum(ACCOUNT_TYPES),
          name: z
            .string()
            .trim()
            .min(1, { error: t("errors.name_required") })
            .max(60, { error: t("errors.name_too_long") }),
          currencyCode: z.enum(SUPPORTED_ACCOUNT_CURRENCY_CODES),
          color: z.custom<AccentColor | null>(
            (value) => value === null || isAccentColor(String(value)),
          ),
          initialBalance: z.string(),
          creditLimit: z.string(),
          closingDay: z.number().int().min(1).max(31).nullable(),
          dueDay: z.number().int().min(1).max(31).nullable(),
        })
        .superRefine((values, ctx) => {
          const targetMinorUnits =
            currencyByCode.get(values.currencyCode)?.minorUnits ??
            getCurrencyMinorUnits(values.currencyCode);

          if (!isEditing && values.initialBalance.trim().length > 0) {
            const parsedBalance = parseMoneyInputToMinorUnits(
              values.initialBalance,
              targetMinorUnits,
              locale,
              { allowZero: true },
            );
            if (!parsedBalance.ok) {
              ctx.addIssue({
                code: "custom",
                path: ["initialBalance"],
                message: resolveMoneyError(
                  parsedBalance.error,
                  values.currencyCode,
                ),
              });
            }
          }

          if (values.type === "credit_card") {
            const parsedLimit = parseMoneyInputToMinorUnits(
              values.creditLimit,
              targetMinorUnits,
              locale,
              { allowZero: false },
            );
            if (!parsedLimit.ok) {
              ctx.addIssue({
                code: "custom",
                path: ["creditLimit"],
                message: resolveMoneyError(
                  parsedLimit.error,
                  values.currencyCode,
                ),
              });
            }

            if (values.closingDay === null) {
              ctx.addIssue({
                code: "custom",
                path: ["closingDay"],
                message: t("errors.required"),
              });
            }

            if (values.dueDay === null) {
              ctx.addIssue({
                code: "custom",
                path: ["dueDay"],
                message: t("errors.required"),
              });
            }
          }
        }),
    [currencyByCode, isEditing, locale, resolveMoneyError, t],
  );

  const form = useForm<AccountFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialAccountValues(
      editingAccount,
      initialType,
      baseCurrency,
      locale,
    ),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(
      buildInitialAccountValues(
        editingAccount,
        initialType,
        baseCurrency,
        locale,
      ),
    );
  }, [isOpen, editingAccount, initialType, baseCurrency, locale, form]);

  const watchedType = useWatch({ control: form.control, name: "type" });
  const watchedCurrency = useWatch({
    control: form.control,
    name: "currencyCode",
  });
  const watchedInitialBalance = useWatch({
    control: form.control,
    name: "initialBalance",
  });
  const watchedCreditLimit = useWatch({
    control: form.control,
    name: "creditLimit",
  });

  const accountType = watchedType ?? initialType;
  const currencyCode = isSupportedAccountCurrencyCode(watchedCurrency)
    ? watchedCurrency
    : baseCurrency;
  const activeCurrency = currencyByCode.get(currencyCode);
  const minorUnits: CurrencyMinorUnits = activeCurrency?.minorUnits ?? 2;
  const currencySymbol = activeCurrency?.symbol ?? currencyCode;
  const isCreditCard = accountType === "credit_card";

  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const trimmedBalancePreview = (watchedInitialBalance ?? "").trim();
  const parsedBalancePreview =
    trimmedBalancePreview.length === 0
      ? { ok: true as const, minorUnitsAmount: 0 }
      : parseMoneyInputToMinorUnits(
          watchedInitialBalance ?? "",
          minorUnits,
          locale,
          { allowZero: true },
        );

  const parsedCreditLimitPreview = parseMoneyInputToMinorUnits(
    watchedCreditLimit ?? "",
    minorUnits,
    locale,
    { allowZero: false },
  );

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function onSubmit(values: AccountFormValues) {
    clearRootError();

    const targetMinorUnits =
      currencyByCode.get(values.currencyCode)?.minorUnits ??
      getCurrencyMinorUnits(values.currencyCode);
    const trimmedName = values.name.trim();

    const parsedLimit =
      values.type === "credit_card"
        ? parseMoneyInputToMinorUnits(
            values.creditLimit,
            targetMinorUnits,
            locale,
            { allowZero: false },
          )
        : null;

    if (
      values.type === "credit_card" &&
      (!parsedLimit?.ok || values.closingDay === null || values.dueDay === null)
    ) {
      return;
    }

    try {
      if (isEditing && editingAccount) {
        const result = await updateAccountAction(editingAccount.id, {
          name: trimmedName,
          color: values.color,
          ...(values.type === "credit_card" &&
          parsedLimit?.ok &&
          values.closingDay !== null &&
          values.dueDay !== null
            ? {
                creditLimitMinorUnits: parsedLimit.minorUnitsAmount,
                closingDay: values.closingDay,
                dueDay: values.dueDay,
              }
            : {}),
        });

        if (!result.ok) {
          form.setError("root", {
            type: "server",
            message:
              result.errorCode === "UNAUTHORIZED"
                ? tCommon("errors.unauthorized")
                : t("errors.save_failed"),
          });
          return;
        }

        toast.success(t("toast.updatedTitle"), {
          description: t("toast.updatedDescription", {
            name: result.data.name,
          }),
        });
        onOpenChange(false);
        router.refresh();
        return;
      }

      const parsedBalance =
        values.initialBalance.trim().length === 0
          ? { ok: true as const, minorUnitsAmount: 0 }
          : parseMoneyInputToMinorUnits(
              values.initialBalance,
              targetMinorUnits,
              locale,
              { allowZero: true },
            );

      if (!parsedBalance.ok) {
        return;
      }

      const payload =
        values.type === "credit_card"
          ? parsedLimit?.ok &&
            values.closingDay !== null &&
            values.dueDay !== null
            ? {
                type: "credit_card" as const,
                name: trimmedName,
                currencyCode: values.currencyCode,
                initialBalanceMinorUnits: parsedBalance.minorUnitsAmount,
                color: values.color,
                creditLimitMinorUnits: parsedLimit.minorUnitsAmount,
                closingDay: values.closingDay,
                dueDay: values.dueDay,
              }
            : null
          : {
              type: values.type,
              name: trimmedName,
              currencyCode: values.currencyCode,
              initialBalanceMinorUnits: parsedBalance.minorUnitsAmount,
              color: values.color,
            };

      if (!payload) {
        return;
      }

      const result = await createAccountAction(payload);
      if (!result.ok) {
        form.setError("root", {
          type: "server",
          message:
            result.errorCode === "UNAUTHORIZED"
              ? tCommon("errors.unauthorized")
              : t("errors.save_failed"),
        });
        return;
      }

      toast.success(t("toast.createdTitle"), {
        description: t("toast.createdDescription", { name: result.data.name }),
      });
      onOpenChange(false);
      router.refresh();
    } catch {
      form.setError("root", {
        type: "server",
        message: t("errors.save_failed"),
      });
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!isSubmitting) {
          onOpenChange(open);
        }
      }}
      className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-lg"
    >
      <DialogHeader className="text-start">
        <DialogTitle>
          {isEditing ? t("actions.editTitle") : t("actions.createTitle")}
        </DialogTitle>
        <DialogDescription>
          {isEditing
            ? t("actions.editDescription")
            : t("actions.createDescription")}
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-5"
        noValidate
      >
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <RadioGroup
              value={field.value}
              isDisabled={isEditing || isSubmitting}
              onChange={(nextValue) => {
                if (
                  nextValue === "cash" ||
                  nextValue === "debit" ||
                  nextValue === "credit_card"
                ) {
                  field.onChange(nextValue);
                  clearRootError();
                }
              }}
            >
              <FieldLabel>{t("fields.type")}</FieldLabel>
              <div className="grid grid-cols-3 gap-2">
                {ACCOUNT_TYPES.map((typeOption) => {
                  const Icon = ACCOUNT_TYPE_ICONS[typeOption];
                  return (
                    <Radio
                      key={typeOption}
                      value={typeOption}
                      className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2 py-3 text-center text-xs font-medium transition-colors select-none hover:border-primary/50 hover:bg-accent/40 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/10 data-selected:text-primary data-selected:ring-1 data-selected:ring-primary"
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span>{t(`types.${typeOption}`)}</span>
                    </Radio>
                  );
                })}
              </div>
            </RadioGroup>
          )}
        />

        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("fields.name")}
              value={field.value}
              isRequired
              isDisabled={isSubmitting}
              isInvalid={Boolean(fieldState.error)}
              onChange={(nextValue) => {
                field.onChange(nextValue);
                clearRootError();
              }}
              onBlur={field.onBlur}
            >
              <FieldLabel>{t("fields.name")}</FieldLabel>
              <InputGroup>
                <TextInput placeholder={t("fields.namePlaceholder")} />
              </InputGroup>
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        <Controller
          control={form.control}
          name="currencyCode"
          render={({ field }) => (
            <div className="flex flex-col gap-1.5">
              <Select
                aria-label={t("fields.currency")}
                value={field.value}
                isDisabled={isEditing || isSubmitting}
                className="flex w-full flex-col gap-1.5"
                onChange={(nextKey) => {
                  if (
                    typeof nextKey === "string" &&
                    isSupportedAccountCurrencyCode(nextKey)
                  ) {
                    field.onChange(nextKey);
                    clearRootError();
                    if (
                      form.formState.touchedFields.initialBalance ||
                      form.formState.isSubmitted
                    ) {
                      void form.trigger("initialBalance");
                    }
                    if (
                      form.formState.touchedFields.creditLimit ||
                      form.formState.isSubmitted
                    ) {
                      void form.trigger("creditLimit");
                    }
                  }
                }}
              >
                <FieldLabel>{t("fields.currency")}</FieldLabel>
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
                        {option.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isEditing ? (
                <FieldDescription>
                  {t("fields.currencyLocked")}
                </FieldDescription>
              ) : null}
            </div>
          )}
        />

        {!isEditing ? (
          <Controller
            control={form.control}
            name="initialBalance"
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                aria-label={
                  isCreditCard
                    ? t("fields.initialDebt")
                    : t("fields.initialBalance")
                }
                value={field.value}
                isDisabled={isSubmitting}
                isInvalid={Boolean(fieldState.error)}
                onChange={(nextValue) => {
                  field.onChange(nextValue);
                  clearRootError();
                }}
                onBlur={() => {
                  field.onBlur();
                  if (field.value.trim().length === 0) {
                    return;
                  }
                  const parsed = parseMoneyInputToMinorUnits(
                    field.value,
                    minorUnits,
                    locale,
                    { allowZero: true },
                  );
                  if (parsed.ok && parsed.minorUnitsAmount !== 0) {
                    field.onChange(
                      formatMinorUnitsForInput(
                        parsed.minorUnitsAmount,
                        minorUnits,
                        locale,
                      ),
                    );
                  }
                }}
              >
                <FieldLabel>
                  {isCreditCard
                    ? t("fields.initialDebt")
                    : t("fields.initialBalance")}
                </FieldLabel>
                <InputGroup>
                  <span className="flex h-full shrink-0 items-center border-e border-input bg-muted/40 ps-3 pe-2.5 text-sm font-medium text-muted-foreground select-none">
                    {currencySymbol}
                  </span>
                  <TextInput
                    inputMode={minorUnits === 0 ? "numeric" : "decimal"}
                    placeholder={formatMinorUnitsForInput(
                      0,
                      minorUnits,
                      locale,
                    )}
                    dir="ltr"
                    className="text-start font-mono tabular-nums"
                  />
                  <span className="flex h-full shrink-0 items-center ps-2 pe-3 text-xs font-semibold tracking-wide text-muted-foreground select-none">
                    {currencyCode}
                  </span>
                </InputGroup>
                <FieldDescription>
                  {isCreditCard
                    ? t("fields.initialDebtDescription")
                    : t("fields.initialBalanceDescription")}
                </FieldDescription>
                {parsedBalancePreview.ok && trimmedBalancePreview.length > 0 ? (
                  <p className="text-start text-xs font-medium text-foreground">
                    {t("fields.amountPreview", {
                      formatted: formatMinorUnitsAsCurrency(
                        parsedBalancePreview.minorUnitsAmount,
                        currencyCode,
                        locale,
                      ),
                    })}
                  </p>
                ) : null}
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </TextField>
            )}
          />
        ) : null}

        {isCreditCard ? (
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/25 p-4">
            <Controller
              control={form.control}
              name="creditLimit"
              render={({ field, fieldState }) => (
                <TextField
                  name={field.name}
                  aria-label={t("fields.creditLimit")}
                  value={field.value}
                  isRequired
                  isDisabled={isSubmitting}
                  isInvalid={Boolean(fieldState.error)}
                  onChange={(nextValue) => {
                    field.onChange(nextValue);
                    clearRootError();
                  }}
                  onBlur={() => {
                    field.onBlur();
                    const parsed = parseMoneyInputToMinorUnits(
                      field.value,
                      minorUnits,
                      locale,
                      { allowZero: false },
                    );
                    if (parsed.ok) {
                      field.onChange(
                        formatMinorUnitsForInput(
                          parsed.minorUnitsAmount,
                          minorUnits,
                          locale,
                        ),
                      );
                    }
                  }}
                >
                  <FieldLabel>{t("fields.creditLimit")}</FieldLabel>
                  <InputGroup>
                    <span className="flex h-full shrink-0 items-center border-e border-input bg-muted/40 ps-3 pe-2.5 text-sm font-medium text-muted-foreground select-none">
                      {currencySymbol}
                    </span>
                    <TextInput
                      inputMode={minorUnits === 0 ? "numeric" : "decimal"}
                      placeholder={sampleExample}
                      dir="ltr"
                      className="text-start font-mono tabular-nums"
                    />
                    <span className="flex h-full shrink-0 items-center ps-2 pe-3 text-xs font-semibold tracking-wide text-muted-foreground select-none">
                      {currencyCode}
                    </span>
                  </InputGroup>
                  {parsedCreditLimitPreview.ok ? (
                    <p className="text-start text-xs font-medium text-foreground">
                      {t("fields.amountPreview", {
                        formatted: formatMinorUnitsAsCurrency(
                          parsedCreditLimitPreview.minorUnitsAmount,
                          currencyCode,
                          locale,
                        ),
                      })}
                    </p>
                  ) : null}
                  {fieldState.error?.message ? (
                    <FieldMessage>{fieldState.error.message}</FieldMessage>
                  ) : null}
                </TextField>
              )}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="closingDay"
                render={({ field, fieldState }) => (
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel>{t("fields.closingDay")}</FieldLabel>
                    <DayOfMonthPicker
                      value={field.value}
                      onChange={(nextDay) => {
                        field.onChange(nextDay);
                        field.onBlur();
                        clearRootError();
                      }}
                      placeholder={t("fields.dayPlaceholder")}
                      ariaLabel={t("fields.closingDay")}
                      isDisabled={isSubmitting}
                      isInvalid={Boolean(fieldState.error)}
                    />
                    {fieldState.error?.message ? (
                      <FieldMessage>{fieldState.error.message}</FieldMessage>
                    ) : null}
                  </div>
                )}
              />

              <Controller
                control={form.control}
                name="dueDay"
                render={({ field, fieldState }) => (
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel>{t("fields.dueDay")}</FieldLabel>
                    <DayOfMonthPicker
                      value={field.value}
                      onChange={(nextDay) => {
                        field.onChange(nextDay);
                        field.onBlur();
                        clearRootError();
                      }}
                      placeholder={t("fields.dayPlaceholder")}
                      ariaLabel={t("fields.dueDay")}
                      isDisabled={isSubmitting}
                      isInvalid={Boolean(fieldState.error)}
                    />
                    {fieldState.error?.message ? (
                      <FieldMessage>{fieldState.error.message}</FieldMessage>
                    ) : null}
                  </div>
                )}
              />
            </div>
          </div>
        ) : null}

        <Controller
          control={form.control}
          name="color"
          render={({ field }) => (
            <RadioGroup
              orientation="horizontal"
              value={field.value ?? "default"}
              isDisabled={isSubmitting}
              onChange={(nextValue) => {
                if (nextValue === "default") {
                  field.onChange(null);
                  return;
                }
                if (isAccentColor(nextValue)) {
                  field.onChange(nextValue);
                }
              }}
            >
              <FieldLabel>{t("fields.color")}</FieldLabel>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Radio
                  value="default"
                  aria-label={t("fields.colorDefault")}
                  className="group flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-muted text-muted-foreground transition-transform data-focus-visible:ring-2 data-focus-visible:ring-ring data-selected:scale-110 data-selected:border-foreground data-selected:ring-2 data-selected:ring-foreground/20"
                >
                  <span className="sr-only">{t("fields.colorDefault")}</span>
                  <CheckIcon
                    aria-hidden="true"
                    className="hidden size-3.5 text-foreground group-data-selected:block"
                  />
                </Radio>
                {ACCENT_COLORS.map((swatch) => (
                  <Radio
                    key={swatch.key}
                    value={swatch.key}
                    aria-label={swatch.label}
                    className={cn(
                      "group flex size-7 cursor-pointer items-center justify-center rounded-full transition-transform data-focus-visible:ring-2 data-focus-visible:ring-ring data-selected:scale-110 data-selected:ring-2 data-selected:ring-foreground/40",
                      swatch.previewClass,
                    )}
                  >
                    <span className="sr-only">{swatch.label}</span>
                    <CheckIcon
                      aria-hidden="true"
                      className="hidden size-3.5 text-white group-data-selected:block"
                    />
                  </Radio>
                ))}
              </div>
            </RadioGroup>
          )}
        />

        {rootErrorMessage ? (
          <FieldMessage>{rootErrorMessage}</FieldMessage>
        ) : null}

        <DialogFooter className="-mx-6 -mb-6 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            size="lg"
            isDisabled={isSubmitting}
            onPress={() => onOpenChange(false)}
          >
            {tCommon("actions.cancel")}
          </Button>
          <Button type="submit" size="lg" isDisabled={isSubmitting}>
            {isSubmitting
              ? isEditing
                ? t("actions.saving")
                : t("actions.creating")
              : isEditing
                ? tCommon("actions.save")
                : t("actions.create")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
