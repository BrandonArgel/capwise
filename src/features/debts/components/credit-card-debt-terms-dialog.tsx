"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import {
  formatAprBps,
  parseAprInputToBps,
} from "@/features/debts/lib/debt-payoff-simulator";
import type { CreditCardDebtDto } from "@/features/debts/schemas/debt-schema";
import { updateCreditCardDebtTermsAction } from "@/features/debts/server/actions";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import {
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

interface CreditCardDebtTermsDialogProps {
  locale: Locale;
  isOpen: boolean;
  card: CreditCardDebtDto | null;
  onOpenChange: (open: boolean) => void;
}

interface CreditCardTermsFormValues {
  interestRate: string;
  minimumPayment: string;
}

function buildInitialValues(
  card: CreditCardDebtDto | null,
  locale: Locale,
): CreditCardTermsFormValues {
  if (!card) {
    return { interestRate: "0", minimumPayment: "" };
  }

  const cardMinorUnits = getCurrencyMinorUnits(card.currencyCode);
  return {
    interestRate: formatAprBps(card.interestRateBps),
    minimumPayment: card.hasConfiguredMinimumPayment
      ? formatMinorUnitsForInput(
          card.minimumPaymentMinorUnits,
          cardMinorUnits,
          locale,
        )
      : "",
  };
}

export function CreditCardDebtTermsDialog({
  locale,
  isOpen,
  card,
  onOpenChange,
}: CreditCardDebtTermsDialogProps) {
  const t = useTranslations("features.debts");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const currencyCode = card?.currencyCode ?? "USD";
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
          interestRate: z.string(),
          minimumPayment: z.string(),
        })
        .superRefine((values, ctx) => {
          if (values.interestRate.trim().length > 0) {
            if (parseAprInputToBps(values.interestRate) === null) {
              ctx.addIssue({
                code: "custom",
                path: ["interestRate"],
                message: t("errors.invalid_interest_rate"),
              });
            }
          }

          if (values.minimumPayment.trim().length > 0) {
            const parsedMinimum = parseMoneyInputToMinorUnits(
              values.minimumPayment,
              minorUnits,
              locale,
              { allowZero: false },
            );
            if (!parsedMinimum.ok) {
              ctx.addIssue({
                code: "custom",
                path: ["minimumPayment"],
                message: resolveMoneyParseErrorMessage(
                  parsedMinimum.error,
                  tMoney,
                  {
                    currencyCode,
                    minorUnits,
                    sampleExample,
                  },
                ),
              });
            }
          }
        }),
    [currencyCode, locale, minorUnits, sampleExample, t, tMoney],
  );

  const form = useForm<CreditCardTermsFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialValues(card, locale),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(buildInitialValues(card, locale));
  }, [isOpen, card, locale, form]);

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function onSubmit(values: CreditCardTermsFormValues) {
    if (!card) {
      return;
    }

    clearRootError();
    const resolvedAprBps =
      values.interestRate.trim().length === 0
        ? 0
        : parseAprInputToBps(values.interestRate);

    if (resolvedAprBps === null) {
      return;
    }

    const isMinimumBlank = values.minimumPayment.trim().length === 0;
    let minimumPaymentMinorUnits: number | null = null;
    if (!isMinimumBlank) {
      const parsedMinimum = parseMoneyInputToMinorUnits(
        values.minimumPayment,
        minorUnits,
        locale,
        { allowZero: false },
      );
      if (!parsedMinimum.ok) {
        return;
      }
      minimumPaymentMinorUnits = parsedMinimum.minorUnitsAmount;
    }

    try {
      const result = await updateCreditCardDebtTermsAction(card.id, {
        interestRateBps: resolvedAprBps,
        minimumPaymentMinorUnits,
      });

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

      toast.success(t("toast.cardTermsUpdatedTitle"), {
        description: t("toast.cardTermsUpdatedDescription", {
          name: result.data.name,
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
        <DialogTitle>{t("cardTermsDialog.title")}</DialogTitle>
        <DialogDescription>
          {t("cardTermsDialog.description", { name: card?.name ?? "" })}
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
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

        <Controller
          control={form.control}
          name="minimumPayment"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              aria-label={t("cardTermsDialog.minimumPaymentLabel")}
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
                {t("cardTermsDialog.minimumPaymentLabel")}
              </FieldLabel>
              <InputGroup>
                <span className="flex h-full shrink-0 items-center border-e border-input bg-muted/40 ps-3 pe-2.5 text-sm font-medium text-muted-foreground select-none">
                  {currencySymbol}
                </span>
                <TextInput
                  inputMode={minorUnits === 0 ? "numeric" : "decimal"}
                  placeholder={t("cardTermsDialog.minimumPaymentPlaceholder")}
                  dir="ltr"
                  className="text-start font-mono tabular-nums"
                />
              </InputGroup>
              <FieldDescription>
                {t("cardTermsDialog.minimumPaymentHelp")}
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
            {isSubmitting ? t("formDialog.saving") : t("formDialog.saveUpdate")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
