"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import type { AccountDto } from "@/features/accounts/schemas/account-schema";
import {
  type PeriodIncomeActionErrorCode,
  updatePeriodIncomeAction,
} from "@/features/budget-periods/server/actions";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
  type CurrencyCode,
  formatMinorUnitsAsCurrency,
  formatMinorUnitsForInput,
  getCurrencyMinorUnits,
  getCurrencySymbol,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { resolveMoneyParseErrorMessage } from "@/shared/i18n/money-error-message";
import type { Locale } from "@/shared/i18n/routing";
import { Button } from "@/shared/ui/button";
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

type IncomeMode = "set" | "add";

interface PeriodIncomeDialogProps {
  locale: Locale;
  currencyCode: CurrencyCode;
  currentIncomeMinorUnits: number;
  liquidAccounts: AccountDto[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

interface PeriodIncomeFormValues {
  mode: IncomeMode;
  amount: string;
  selectedAccountKey: string;
  description: string;
}

const NO_ACCOUNT_KEY = "__none__";

const ERROR_KEY_MAP: Partial<Record<PeriodIncomeActionErrorCode, string>> = {
  NO_ACTIVE_PERIOD: "no_active_period",
  AMOUNT_TOO_LARGE: "amount_too_large",
  ACCOUNT_NOT_FOUND: "account_not_found",
  INVALID_ACCOUNT_TYPE: "invalid_account_type",
  CURRENCY_MISMATCH: "currency_mismatch",
  CONFLICT: "conflict",
};

export function PeriodIncomeDialog({
  locale,
  currencyCode,
  currentIncomeMinorUnits,
  liquidAccounts,
  isOpen,
  onOpenChange,
}: PeriodIncomeDialogProps) {
  const t = useTranslations("features.budgetPeriods.incomeDialog");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const currencySymbol = getCurrencySymbol(currencyCode, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const formSchema = useMemo(
    () =>
      z
        .object({
          mode: z.enum(["set", "add"]),
          amount: z.string(),
          selectedAccountKey: z.string(),
          description: z
            .string()
            .trim()
            .max(120, { error: t("errors.description_too_long") }),
        })
        .superRefine((values, ctx) => {
          const parsedAmount = parseMoneyInputToMinorUnits(
            values.amount,
            minorUnits,
            locale,
            { allowZero: false },
          );
          if (!parsedAmount.ok) {
            ctx.addIssue({
              code: "custom",
              path: ["amount"],
              message: resolveMoneyParseErrorMessage(
                parsedAmount.error,
                tMoney,
                {
                  currencyCode,
                  minorUnits,
                  sampleExample,
                },
              ),
            });
          }
        }),
    [currencyCode, locale, minorUnits, sampleExample, t, tMoney],
  );

  const form = useForm<PeriodIncomeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      mode: "set",
      amount: formatMinorUnitsForInput(
        currentIncomeMinorUnits,
        minorUnits,
        locale,
      ),
      selectedAccountKey: NO_ACCOUNT_KEY,
      description: "",
    },
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset({
      mode: "set",
      amount: formatMinorUnitsForInput(
        currentIncomeMinorUnits,
        minorUnits,
        locale,
      ),
      selectedAccountKey: NO_ACCOUNT_KEY,
      description: "",
    });
  }, [isOpen, currentIncomeMinorUnits, minorUnits, locale, form]);

  const watchedMode = useWatch({ control: form.control, name: "mode" });
  const watchedAmount = useWatch({ control: form.control, name: "amount" });

  const mode: IncomeMode = watchedMode ?? "set";
  const parsedAmountPreview = parseMoneyInputToMinorUnits(
    watchedAmount ?? "",
    minorUnits,
    locale,
    { allowZero: false },
  );

  const previewNewTotal =
    mode === "add" && parsedAmountPreview.ok
      ? Number(
          BigInt(currentIncomeMinorUnits) +
            BigInt(parsedAmountPreview.minorUnitsAmount),
        )
      : null;

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  function handleModeChange(nextValue: string) {
    if (nextValue !== "set" && nextValue !== "add") {
      return;
    }
    form.setValue("mode", nextValue);
    form.clearErrors();
    if (nextValue === "add") {
      form.setValue("amount", "", { shouldTouch: false });
    } else {
      form.setValue(
        "amount",
        formatMinorUnitsForInput(currentIncomeMinorUnits, minorUnits, locale),
        { shouldTouch: false },
      );
    }
  }

  async function onSubmit(values: PeriodIncomeFormValues) {
    clearRootError();

    const parsedAmount = parseMoneyInputToMinorUnits(
      values.amount,
      minorUnits,
      locale,
      { allowZero: false },
    );
    if (!parsedAmount.ok) {
      return;
    }

    const trimmedDescription = values.description.trim();

    try {
      const payload =
        values.mode === "set"
          ? {
              mode: "set" as const,
              amountMinorUnits: parsedAmount.minorUnitsAmount,
            }
          : {
              mode: "add" as const,
              amountMinorUnits: parsedAmount.minorUnitsAmount,
              accountId:
                values.selectedAccountKey !== NO_ACCOUNT_KEY
                  ? values.selectedAccountKey
                  : null,
              description:
                trimmedDescription.length > 0 ? trimmedDescription : null,
            };

      const result = await updatePeriodIncomeAction(payload);
      if (!result.ok) {
        if (result.errorCode === "UNAUTHORIZED") {
          form.setError("root", {
            type: "server",
            message: tCommon("errors.unauthorized"),
          });
          return;
        }
        const mappedKey = ERROR_KEY_MAP[result.errorCode];
        form.setError("root", {
          type: "server",
          message: mappedKey
            ? t(`errors.${mappedKey}`)
            : t("errors.save_failed"),
        });
        return;
      }

      toast.success(
        values.mode === "set" ? t("toast.updatedTitle") : t("toast.addedTitle"),
        {
          description: t("toast.successDescription", {
            total: formatMinorUnitsAsCurrency(
              result.data.incomeMinorUnits,
              currencyCode,
              locale,
            ),
          }),
        },
      );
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
      className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md"
    >
      <DialogHeader className="text-start">
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Controller
          control={form.control}
          name="mode"
          render={({ field }) => (
            <RadioGroup
              value={field.value}
              isDisabled={isSubmitting}
              onChange={handleModeChange}
            >
              <div className="grid grid-cols-2 gap-2">
                <Radio
                  value="set"
                  className="flex cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-3 py-2.5 text-center text-xs font-medium transition-colors select-none hover:border-primary/50 hover:bg-accent/40 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/10 data-selected:text-primary data-selected:ring-1 data-selected:ring-primary"
                >
                  <span>{t("modes.set")}</span>
                </Radio>
                <Radio
                  value="add"
                  className="flex cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-3 py-2.5 text-center text-xs font-medium transition-colors select-none hover:border-primary/50 hover:bg-accent/40 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/10 data-selected:text-primary data-selected:ring-1 data-selected:ring-primary"
                >
                  <span>{t("modes.add")}</span>
                </Radio>
              </div>
            </RadioGroup>
          )}
        />

        <Controller
          control={form.control}
          name="amount"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={
                mode === "set"
                  ? t("fields.baseAmount")
                  : t("fields.extraAmount")
              }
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
              <FieldLabel>
                {mode === "set"
                  ? t("fields.baseAmount")
                  : t("fields.extraAmount")}
              </FieldLabel>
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
              {previewNewTotal !== null ? (
                <FieldDescription>
                  {t("fields.newTotalPreview", {
                    total: formatMinorUnitsAsCurrency(
                      previewNewTotal,
                      currencyCode,
                      locale,
                    ),
                  })}
                </FieldDescription>
              ) : null}
              {fieldState.error?.message ? (
                <FieldMessage>{fieldState.error.message}</FieldMessage>
              ) : null}
            </TextField>
          )}
        />

        {mode === "add" ? (
          <>
            <Controller
              control={form.control}
              name="selectedAccountKey"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <Select
                    aria-label={t("fields.account")}
                    value={field.value}
                    isDisabled={isSubmitting}
                    className="flex w-full flex-col gap-1.5"
                    onChange={(nextKey) => {
                      if (typeof nextKey === "string") {
                        field.onChange(nextKey);
                        clearRootError();
                      }
                    }}
                  >
                    <FieldLabel>{t("fields.account")}</FieldLabel>
                    <SelectTrigger className="h-10 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      <SelectItem
                        id={NO_ACCOUNT_KEY}
                        textValue={t("fields.noAccount")}
                      >
                        <span>{t("fields.noAccount")}</span>
                      </SelectItem>
                      {liquidAccounts.map((account) => {
                        const formattedBalance = formatMinorUnitsAsCurrency(
                          account.currentBalanceMinorUnits,
                          account.currencyCode,
                          locale,
                        );
                        return (
                          <SelectItem
                            key={account.id}
                            id={account.id}
                            textValue={`${account.name} ${formattedBalance}`}
                          >
                            <span className="truncate font-medium">
                              {account.name}
                            </span>
                            <span className="ms-auto font-mono text-xs text-muted-foreground tabular-nums">
                              {formattedBalance}
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  <FieldDescription>{t("fields.accountHint")}</FieldDescription>
                </div>
              )}
            />

            <Controller
              control={form.control}
              name="description"
              render={({ field, fieldState }) => (
                <TextField
                  name={field.name}
                  aria-label={t("fields.description")}
                  value={field.value}
                  isDisabled={isSubmitting}
                  isInvalid={Boolean(fieldState.error)}
                  onChange={(nextValue) => {
                    field.onChange(nextValue);
                    clearRootError();
                  }}
                  onBlur={field.onBlur}
                >
                  <FieldLabel>{t("fields.description")}</FieldLabel>
                  <InputGroup>
                    <TextInput
                      placeholder={t("fields.descriptionPlaceholder")}
                    />
                  </InputGroup>
                  {fieldState.error?.message ? (
                    <FieldMessage>{fieldState.error.message}</FieldMessage>
                  ) : null}
                </TextField>
              )}
            />
          </>
        ) : null}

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
              ? t("actions.saving")
              : mode === "set"
                ? t("actions.update")
                : t("actions.add")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
