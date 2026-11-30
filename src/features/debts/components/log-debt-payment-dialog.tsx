"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import type { StandaloneDebtDto } from "@/features/debts/schemas/debt-schema";
import { recordDebtPaymentAction } from "@/features/debts/server/actions";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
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
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface LogDebtPaymentDialogProps {
  locale: Locale;
  isOpen: boolean;
  debt: StandaloneDebtDto | null;
  recommendedPaymentMinorUnits: number | null;
  onOpenChange: (open: boolean) => void;
}

interface LogDebtPaymentFormValues {
  amount: string;
}

function buildInitialValues(
  debt: StandaloneDebtDto | null,
  recommendedPaymentMinorUnits: number | null,
  locale: Locale,
): LogDebtPaymentFormValues {
  if (!debt) {
    return { amount: "" };
  }

  const debtMinorUnits = getCurrencyMinorUnits(debt.currencyCode);
  const defaultMinor =
    recommendedPaymentMinorUnits !== null && recommendedPaymentMinorUnits > 0
      ? Math.min(debt.balanceMinorUnits, recommendedPaymentMinorUnits)
      : Math.min(debt.balanceMinorUnits, debt.minimumPaymentMinorUnits);

  return {
    amount:
      defaultMinor > 0
        ? formatMinorUnitsForInput(defaultMinor, debtMinorUnits, locale)
        : "",
  };
}

export function LogDebtPaymentDialog({
  locale,
  isOpen,
  debt,
  recommendedPaymentMinorUnits,
  onOpenChange,
}: LogDebtPaymentDialogProps) {
  const t = useTranslations("features.debts");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const currencyCode = debt?.currencyCode ?? "USD";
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
          amount: z.string(),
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
    [currencyCode, locale, minorUnits, sampleExample, tMoney],
  );

  const form = useForm<LogDebtPaymentFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialValues(
      debt,
      recommendedPaymentMinorUnits,
      locale,
    ),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(buildInitialValues(debt, recommendedPaymentMinorUnits, locale));
  }, [isOpen, debt, recommendedPaymentMinorUnits, locale, form]);

  const watchedAmount = useWatch({
    control: form.control,
    name: "amount",
  });
  const parsedAmountPreview = parseMoneyInputToMinorUnits(
    watchedAmount ?? "",
    minorUnits,
    locale,
    { allowZero: false },
  );

  const projectedBalanceMinorUnits =
    debt && parsedAmountPreview.ok
      ? Number(
          BigInt(debt.balanceMinorUnits) >
            BigInt(parsedAmountPreview.minorUnitsAmount)
            ? BigInt(debt.balanceMinorUnits) -
                BigInt(parsedAmountPreview.minorUnitsAmount)
            : BigInt(0),
        )
      : (debt?.balanceMinorUnits ?? 0);

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function onSubmit(values: LogDebtPaymentFormValues) {
    if (!debt) {
      return;
    }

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

    try {
      const result = await recordDebtPaymentAction(debt.id, {
        amountMinorUnits: parsedAmount.minorUnitsAmount,
      });

      if (!result.ok) {
        form.setError("root", {
          type: "server",
          message:
            result.errorCode === "UNAUTHORIZED"
              ? tCommon("errors.unauthorized")
              : result.errorCode === "ALREADY_PAID_OFF"
                ? t("errors.alreadyPaidOff")
                : result.errorCode === "NOT_FOUND"
                  ? t("errors.notFound")
                  : t("errors.saveFailed"),
        });
        return;
      }

      toast.success(t("toast.paymentRecordedTitle"), {
        description: t("toast.paymentRecordedDescription", {
          name: result.data.name,
          balance: formatMinorUnitsAsCurrency(
            result.data.newBalanceMinorUnits,
            currencyCode,
            locale,
          ),
        }),
      });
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
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} className="sm:max-w-md">
      <DialogHeader className="text-start">
        <DialogTitle>{t("paymentDialog.title")}</DialogTitle>
        <DialogDescription>
          {t("paymentDialog.description", {
            name: debt?.name ?? "",
            balance: formatMinorUnitsAsCurrency(
              debt?.balanceMinorUnits ?? 0,
              currencyCode,
              locale,
            ),
          })}
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        <Controller
          control={form.control}
          name="amount"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("paymentDialog.amountLabel")}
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
              <FieldLabel>{t("paymentDialog.amountLabel")}</FieldLabel>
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
              {parsedAmountPreview.ok ? (
                <FieldDescription>
                  {t("paymentDialog.projectedBalance", {
                    balance: formatMinorUnitsAsCurrency(
                      projectedBalanceMinorUnits,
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
              ? t("paymentDialog.submitting")
              : t("paymentDialog.submit")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
