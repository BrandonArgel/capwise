"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import {
  isSupportedAccountCurrencyCode,
  SUPPORTED_ACCOUNT_CURRENCY_CODES,
} from "@/features/accounts/schemas/account-schema";
import {
  formatAprBps,
  parseAprInputToBps,
} from "@/features/debts/lib/debt-payoff-simulator";
import type { StandaloneDebtDto } from "@/features/debts/schemas/debt-schema";
import {
  createDebtAction,
  updateDebtAction,
} from "@/features/debts/server/actions";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
  type CurrencyCode,
  formatMinorUnitsForInput,
  getCurrencyDisplayName,
  getCurrencyMinorUnits,
  getCurrencySymbol,
  type MoneyParseError,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { resolveMoneyParseErrorMessage } from "@/shared/i18n/money-error-message";
import type { Locale } from "@/shared/i18n/routing";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface DebtFormDialogProps {
  locale: Locale;
  defaultCurrency: CurrencyCode;
  isOpen: boolean;
  editingDebt: StandaloneDebtDto | null;
  onOpenChange: (open: boolean) => void;
}

interface DebtFormValues {
  name: string;
  lender: string;
  currencyCode: CurrencyCode;
  dueDay: number | null;
  balance: string;
  minimumPayment: string;
  interestRate: string;
}

function buildInitialFormValues(
  editingDebt: StandaloneDebtDto | null,
  defaultCurrency: CurrencyCode,
  locale: Locale,
): DebtFormValues {
  if (editingDebt) {
    const editMinorUnits = getCurrencyMinorUnits(editingDebt.currencyCode);
    return {
      name: editingDebt.name,
      lender: editingDebt.lender ?? "",
      currencyCode: editingDebt.currencyCode,
      dueDay: editingDebt.dueDay,
      balance: formatMinorUnitsForInput(
        editingDebt.balanceMinorUnits,
        editMinorUnits,
        locale,
      ),
      minimumPayment: formatMinorUnitsForInput(
        editingDebt.minimumPaymentMinorUnits,
        editMinorUnits,
        locale,
      ),
      interestRate: formatAprBps(editingDebt.interestRateBps),
    };
  }

  return {
    name: "",
    lender: "",
    currencyCode: defaultCurrency,
    dueDay: null,
    balance: "",
    minimumPayment: "",
    interestRate: "0",
  };
}

export function DebtFormDialog({
  locale,
  defaultCurrency,
  isOpen,
  editingDebt,
  onOpenChange,
}: DebtFormDialogProps) {
  const t = useTranslations("features.debts");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const isEditing = editingDebt !== null;

  const resolveMoneyError = useCallback(
    (error: MoneyParseError, currency: CurrencyCode): string => {
      const targetMinorUnits = getCurrencyMinorUnits(currency);
      const example = formatMinorUnitsForInput(
        getSampleMonthlyIncomeMinorUnits(currency, targetMinorUnits),
        targetMinorUnits,
        locale,
      );
      return resolveMoneyParseErrorMessage(error, tMoney, {
        currencyCode: currency,
        minorUnits: targetMinorUnits,
        sampleExample: example,
      });
    },
    [locale, tMoney],
  );

  const formSchema = useMemo(
    () =>
      z
        .object({
          name: z
            .string()
            .trim()
            .min(1, { error: t("errors.name_required") })
            .max(80, { error: t("errors.name_too_long") }),
          lender: z
            .string()
            .trim()
            .max(80, { error: t("errors.name_too_long") }),
          currencyCode: z.enum(SUPPORTED_ACCOUNT_CURRENCY_CODES),
          dueDay: z.number().int().min(1).max(31).nullable(),
          balance: z.string(),
          minimumPayment: z.string(),
          interestRate: z.string(),
        })
        .superRefine((values, ctx) => {
          const targetMinorUnits = getCurrencyMinorUnits(values.currencyCode);

          const parsedBalance = parseMoneyInputToMinorUnits(
            values.balance,
            targetMinorUnits,
            locale,
            { allowZero: isEditing },
          );
          if (!parsedBalance.ok) {
            ctx.addIssue({
              code: "custom",
              path: ["balance"],
              message: resolveMoneyError(
                parsedBalance.error,
                values.currencyCode,
              ),
            });
          }

          const parsedMinimum = parseMoneyInputToMinorUnits(
            values.minimumPayment,
            targetMinorUnits,
            locale,
            { allowZero: false },
          );
          if (!parsedMinimum.ok) {
            ctx.addIssue({
              code: "custom",
              path: ["minimumPayment"],
              message: resolveMoneyError(
                parsedMinimum.error,
                values.currencyCode,
              ),
            });
          }

          if (values.interestRate.trim().length > 0) {
            const parsedApr = parseAprInputToBps(values.interestRate);
            if (parsedApr === null) {
              ctx.addIssue({
                code: "custom",
                path: ["interestRate"],
                message: t("errors.invalid_interest_rate"),
              });
            }
          }
        }),
    [isEditing, locale, resolveMoneyError, t],
  );

  const form = useForm<DebtFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialFormValues(editingDebt, defaultCurrency, locale),
    mode: "onTouched",
  });

  const watchedCurrency = useWatch({
    control: form.control,
    name: "currencyCode",
  });
  const activeCurrency = isSupportedAccountCurrencyCode(watchedCurrency)
    ? watchedCurrency
    : defaultCurrency;
  const minorUnits = getCurrencyMinorUnits(activeCurrency);
  const currencySymbol = getCurrencySymbol(activeCurrency, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(activeCurrency, minorUnits),
    minorUnits,
    locale,
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(buildInitialFormValues(editingDebt, defaultCurrency, locale));
  }, [isOpen, editingDebt, defaultCurrency, locale, form]);

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function onSubmit(values: DebtFormValues) {
    clearRootError();

    const targetMinorUnits = getCurrencyMinorUnits(values.currencyCode);
    const parsedBalance = parseMoneyInputToMinorUnits(
      values.balance,
      targetMinorUnits,
      locale,
      { allowZero: isEditing },
    );
    const parsedMinimum = parseMoneyInputToMinorUnits(
      values.minimumPayment,
      targetMinorUnits,
      locale,
      { allowZero: false },
    );
    const resolvedAprBps =
      values.interestRate.trim().length === 0
        ? 0
        : parseAprInputToBps(values.interestRate);

    if (!parsedBalance.ok || !parsedMinimum.ok || resolvedAprBps === null) {
      return;
    }

    try {
      const payload = {
        name: values.name.trim(),
        lender: values.lender.trim().length > 0 ? values.lender.trim() : null,
        currencyCode: values.currencyCode,
        balanceMinorUnits: parsedBalance.minorUnitsAmount,
        minimumPaymentMinorUnits: parsedMinimum.minorUnitsAmount,
        interestRateBps: resolvedAprBps,
        dueDay: values.dueDay,
      };

      const result = isEditing
        ? await updateDebtAction(editingDebt.id, payload)
        : await createDebtAction(payload);

      if (!result.ok) {
        form.setError("root", {
          type: "server",
          message:
            result.errorCode === "UNAUTHORIZED"
              ? tCommon("errors.unauthorized")
              : result.errorCode === "NOT_FOUND"
                ? t("errors.notFound")
                : t("errors.saveFailed"),
        });
        return;
      }

      toast.success(
        isEditing ? t("toast.updatedTitle") : t("toast.createdTitle"),
        {
          description: t(
            isEditing ? "toast.updatedDescription" : "toast.createdDescription",
            { name: result.data.name },
          ),
        },
      );
      onOpenChange(false);
      router.refresh();
    } catch {
      form.setError("root", {
        type: "server",
        message: t("errors.saveFailed"),
      });
    }
  }

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} className="sm:max-w-lg">
      <DialogHeader className="text-start">
        <DialogTitle>
          {isEditing ? t("formDialog.editTitle") : t("formDialog.createTitle")}
        </DialogTitle>
        <DialogDescription>
          {isEditing
            ? t("formDialog.editDescription")
            : t("formDialog.createDescription")}
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="name"
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                aria-label={t("formDialog.fields.name")}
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
                <FieldLabel>{t("formDialog.fields.name")}</FieldLabel>
                <TextInput
                  placeholder={t("formDialog.placeholders.name")}
                  maxLength={80}
                />
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </TextField>
            )}
          />

          <Controller
            control={form.control}
            name="lender"
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                aria-label={t("formDialog.fields.lender")}
                value={field.value}
                isDisabled={isSubmitting}
                isInvalid={Boolean(fieldState.error)}
                onChange={(nextValue) => {
                  field.onChange(nextValue);
                  clearRootError();
                }}
                onBlur={field.onBlur}
              >
                <FieldLabel>{t("formDialog.fields.lender")}</FieldLabel>
                <TextInput
                  placeholder={t("formDialog.placeholders.lender")}
                  maxLength={80}
                />
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </TextField>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="currencyCode"
            render={({ field, fieldState }) => (
              <Select
                aria-label={t("formDialog.fields.currency")}
                selectedKey={field.value}
                isDisabled={isSubmitting}
                isInvalid={Boolean(fieldState.error)}
                className="flex w-full flex-col gap-1.5"
                onSelectionChange={(key) => {
                  const strKey = String(key);
                  if (isSupportedAccountCurrencyCode(strKey)) {
                    field.onChange(strKey);
                    clearRootError();
                    if (
                      form.formState.touchedFields.balance ||
                      form.formState.isSubmitted
                    ) {
                      void form.trigger("balance");
                    }
                    if (
                      form.formState.touchedFields.minimumPayment ||
                      form.formState.isSubmitted
                    ) {
                      void form.trigger("minimumPayment");
                    }
                  }
                }}
              >
                <FieldLabel>{t("formDialog.fields.currency")}</FieldLabel>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_ACCOUNT_CURRENCY_CODES.map((code) => (
                    <SelectItem key={code} id={code} textValue={code}>
                      <span className="font-mono font-semibold">{code}</span>
                      <span className="text-muted-foreground">
                        {" — "}
                        {getCurrencyDisplayName(code, locale)}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </Select>
            )}
          />

          <Controller
            control={form.control}
            name="dueDay"
            render={({ field, fieldState }) => (
              <div className="flex flex-col gap-1.5">
                <FieldLabel>{t("formDialog.fields.dueDay")}</FieldLabel>
                <DayOfMonthPicker
                  value={field.value}
                  onChange={(nextDay) => {
                    field.onChange(nextDay);
                    field.onBlur();
                    clearRootError();
                  }}
                  allowEmpty
                  placeholder={t("formDialog.placeholders.dueDay")}
                  ariaLabel={t("formDialog.fields.dueDay")}
                  isDisabled={isSubmitting}
                  isInvalid={Boolean(fieldState.error)}
                  showShortMonthNote={false}
                />
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </div>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="balance"
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                aria-label={t("formDialog.fields.balance")}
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
                    { allowZero: isEditing },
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
                <FieldLabel>{t("formDialog.fields.balance")}</FieldLabel>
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
                </InputGroup>
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </TextField>
            )}
          />

          <Controller
            control={form.control}
            name="minimumPayment"
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                aria-label={t("formDialog.fields.minimumPayment")}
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
                <FieldLabel>{t("formDialog.fields.minimumPayment")}</FieldLabel>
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
                </InputGroup>
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </TextField>
            )}
          />
        </div>

        <Controller
          control={form.control}
          name="interestRate"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("formDialog.fields.interestRate")}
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
                  field.onChange("0");
                  return;
                }
                const parsedApr = parseAprInputToBps(field.value);
                if (parsedApr !== null) {
                  field.onChange(formatAprBps(parsedApr));
                }
              }}
            >
              <FieldLabel>{t("formDialog.fields.interestRate")}</FieldLabel>
              <InputGroup>
                <TextInput
                  inputMode="decimal"
                  placeholder="0"
                  dir="ltr"
                  className="text-start font-mono tabular-nums"
                />
                <span className="flex h-full shrink-0 items-center border-s border-input bg-muted/40 ps-2.5 pe-3 text-sm font-medium text-muted-foreground select-none">
                  %
                </span>
              </InputGroup>
              <FieldDescription>
                {t("formDialog.interestRateHelp")}
              </FieldDescription>
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        {rootErrorMessage ? (
          <FieldMessage>{rootErrorMessage}</FieldMessage>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            isDisabled={isSubmitting}
            onPress={() => onOpenChange(false)}
          >
            {tCommon("actions.cancel")}
          </Button>
          <Button type="submit" isDisabled={isSubmitting}>
            {isSubmitting
              ? t("formDialog.saving")
              : isEditing
                ? t("formDialog.saveUpdate")
                : t("formDialog.saveCreate")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
