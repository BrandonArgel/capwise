"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CreditCardIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import {
  computeInstallmentSchedule,
  computeRemainingAmountMinorUnits,
} from "@/features/installments/lib/installment-math";
import {
  COMMON_INSTALLMENT_COUNTS,
  type InstallmentCategoryOptionDto,
  type InstallmentCreditCardOptionDto,
  MAX_INSTALLMENTS,
  MIN_INSTALLMENTS,
} from "@/features/installments/schemas/installment-schema";
import { createInstallmentPlanAction } from "@/features/installments/server/actions";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import { getTodayUtcIsoDate } from "@/features/transactions/schemas/expense-schema";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import {
  formatMinorUnitsAsCurrency,
  formatMinorUnitsForInput,
  getCurrencyMinorUnits,
  getCurrencySymbol,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { resolveMoneyParseErrorMessage } from "@/shared/i18n/money-error-message";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { DatePicker } from "@/shared/ui/date-picker";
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

const NO_CATEGORY_KEY = "__none__";

interface InstallmentFormDialogProps {
  locale: Locale;
  isOpen: boolean;
  creditCardAccounts: InstallmentCreditCardOptionDto[];
  categories: InstallmentCategoryOptionDto[];
  onOpenChange: (open: boolean) => void;
}

interface InstallmentFormValues {
  accountId: string;
  categoryId: string;
  description: string;
  amount: string;
  totalInstallments: string;
  paidInstallments: string;
  purchaseDate: string;
}

function buildInitialInstallmentValues(
  creditCardAccounts: InstallmentCreditCardOptionDto[],
): InstallmentFormValues {
  return {
    accountId: creditCardAccounts[0]?.id ?? "",
    categoryId: NO_CATEGORY_KEY,
    description: "",
    amount: "",
    totalInstallments: "12",
    paidInstallments: "0",
    purchaseDate: getTodayUtcIsoDate(),
  };
}

export function InstallmentFormDialog({
  locale,
  isOpen,
  creditCardAccounts,
  categories,
  onOpenChange,
}: InstallmentFormDialogProps) {
  const t = useTranslations("features.installments");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const cardById = useMemo(
    () => new Map(creditCardAccounts.map((card) => [card.id, card])),
    [creditCardAccounts],
  );

  const formSchema = useMemo(
    () =>
      z
        .object({
          accountId: z.string().min(1, { error: t("errors.no_credit_cards") }),
          categoryId: z.string(),
          description: z
            .string()
            .trim()
            .min(1, { error: t("errors.description_required") })
            .max(120, { error: t("errors.description_too_long") }),
          amount: z.string(),
          totalInstallments: z.string(),
          paidInstallments: z.string(),
          purchaseDate: z.string(),
        })
        .superRefine((values, ctx) => {
          const card = cardById.get(values.accountId) ?? creditCardAccounts[0];
          const cardCurrency = card?.currencyCode ?? DEFAULT_CURRENCY_CODE;
          const cardMinorUnits = getCurrencyMinorUnits(cardCurrency);
          const example = formatMinorUnitsForInput(
            getSampleMonthlyIncomeMinorUnits(cardCurrency, cardMinorUnits),
            cardMinorUnits,
            locale,
          );

          const parsedAmount = parseMoneyInputToMinorUnits(
            values.amount,
            cardMinorUnits,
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
                  currencyCode: cardCurrency,
                  minorUnits: cardMinorUnits,
                  sampleExample: example,
                },
              ),
            });
          }

          const totalStr = values.totalInstallments.trim();
          const parsedTotal = /^\d{1,2}$/.test(totalStr)
            ? Number.parseInt(totalStr, 10)
            : Number.NaN;
          if (
            Number.isNaN(parsedTotal) ||
            parsedTotal < MIN_INSTALLMENTS ||
            parsedTotal > MAX_INSTALLMENTS
          ) {
            ctx.addIssue({
              code: "custom",
              path: ["totalInstallments"],
              message: t("errors.invalid_installments", {
                min: MIN_INSTALLMENTS,
                max: MAX_INSTALLMENTS,
              }),
            });
          }

          const paidStr = values.paidInstallments.trim();
          const parsedPaid = /^\d{1,2}$/.test(paidStr)
            ? Number.parseInt(paidStr, 10)
            : Number.NaN;
          if (
            Number.isNaN(parsedPaid) ||
            parsedPaid < 0 ||
            (!Number.isNaN(parsedTotal) && parsedPaid >= parsedTotal)
          ) {
            ctx.addIssue({
              code: "custom",
              path: ["paidInstallments"],
              message: t("errors.invalid_paid_installments"),
            });
          }

          if (
            card &&
            parsedAmount.ok &&
            !Number.isNaN(parsedTotal) &&
            parsedTotal >= MIN_INSTALLMENTS &&
            parsedTotal <= MAX_INSTALLMENTS &&
            !Number.isNaN(parsedPaid) &&
            parsedPaid >= 0 &&
            parsedPaid < parsedTotal
          ) {
            const remaining = computeRemainingAmountMinorUnits(
              parsedAmount.minorUnitsAmount,
              parsedTotal,
              parsedPaid,
            );
            if (remaining > card.availableCreditMinorUnits) {
              ctx.addIssue({
                code: "custom",
                path: ["amount"],
                message: t("errors.CREDIT_LIMIT_EXCEEDED"),
              });
            }
          }
        }),
    [cardById, creditCardAccounts, locale, t, tMoney],
  );

  const form = useForm<InstallmentFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: buildInitialInstallmentValues(creditCardAccounts),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    form.reset(buildInitialInstallmentValues(creditCardAccounts));
  }, [isOpen, creditCardAccounts, form]);

  const watchedAccountId = useWatch({
    control: form.control,
    name: "accountId",
  });
  const watchedAmount = useWatch({ control: form.control, name: "amount" });
  const watchedTotal = useWatch({
    control: form.control,
    name: "totalInstallments",
  });
  const watchedPaid = useWatch({
    control: form.control,
    name: "paidInstallments",
  });

  const selectedCard =
    cardById.get(watchedAccountId ?? "") ?? creditCardAccounts[0] ?? null;

  const currencyCode = selectedCard?.currencyCode ?? DEFAULT_CURRENCY_CODE;
  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const currencySymbol = getCurrencySymbol(currencyCode, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const parsedAmountPreview = parseMoneyInputToMinorUnits(
    watchedAmount ?? "",
    minorUnits,
    locale,
    { allowZero: false },
  );
  const parsedTotalInstallments = /^\d{1,2}$/.test((watchedTotal ?? "").trim())
    ? Number.parseInt((watchedTotal ?? "").trim(), 10)
    : Number.NaN;
  const parsedPaidInstallments = /^\d{1,2}$/.test((watchedPaid ?? "").trim())
    ? Number.parseInt((watchedPaid ?? "").trim(), 10)
    : Number.NaN;

  const canPreviewSchedule =
    parsedAmountPreview.ok &&
    !Number.isNaN(parsedTotalInstallments) &&
    parsedTotalInstallments >= MIN_INSTALLMENTS &&
    parsedTotalInstallments <= MAX_INSTALLMENTS;

  const validPaidCount =
    !Number.isNaN(parsedPaidInstallments) &&
    parsedPaidInstallments >= 0 &&
    !Number.isNaN(parsedTotalInstallments) &&
    parsedPaidInstallments < parsedTotalInstallments
      ? parsedPaidInstallments
      : 0;

  const schedulePreview = canPreviewSchedule
    ? computeInstallmentSchedule(
        parsedAmountPreview.minorUnitsAmount,
        parsedTotalInstallments,
      )
    : null;

  const remainingPreviewMinorUnits = canPreviewSchedule
    ? computeRemainingAmountMinorUnits(
        parsedAmountPreview.minorUnitsAmount,
        parsedTotalInstallments,
        validPaidCount,
      )
    : 0;

  const exceedsAvailableCredit =
    selectedCard !== null &&
    remainingPreviewMinorUnits > selectedCard.availableCreditMinorUnits;

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function onSubmit(values: InstallmentFormValues) {
    clearRootError();

    if (!selectedCard) {
      form.setError("root", {
        type: "validation",
        message: t("errors.no_credit_cards"),
      });
      return;
    }

    const parsedAmount = parseMoneyInputToMinorUnits(
      values.amount,
      minorUnits,
      locale,
      { allowZero: false },
    );
    const totalCount = Number.parseInt(values.totalInstallments.trim(), 10);
    const paidCount = Number.parseInt(values.paidInstallments.trim(), 10);

    if (
      !parsedAmount.ok ||
      Number.isNaN(totalCount) ||
      Number.isNaN(paidCount)
    ) {
      return;
    }

    const trimmedDescription = values.description.trim();

    try {
      const result = await createInstallmentPlanAction({
        accountId: selectedCard.id,
        categoryId:
          values.categoryId === NO_CATEGORY_KEY ? null : values.categoryId,
        description: trimmedDescription,
        totalAmountMinorUnits: parsedAmount.minorUnitsAmount,
        totalInstallments: totalCount,
        paidInstallments: paidCount,
        purchaseDate: values.purchaseDate,
      });

      if (!result.ok) {
        if (result.errorCode === "CREDIT_LIMIT_EXCEEDED") {
          form.setError("root", {
            type: "server",
            message: t("errors.CREDIT_LIMIT_EXCEEDED"),
          });
        } else if (result.errorCode === "UNAUTHORIZED") {
          form.setError("root", {
            type: "server",
            message: tCommon("errors.unauthorized"),
          });
        } else {
          form.setError("root", {
            type: "server",
            message: t("errors.create_failed"),
          });
        }
        return;
      }

      toast.success(t("toast.createdTitle"), {
        description: t("toast.createdDescription", {
          description: trimmedDescription,
          count: totalCount,
        }),
      });
      onOpenChange(false);
      router.refresh();
    } catch {
      form.setError("root", {
        type: "server",
        message: t("errors.create_failed"),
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
        <DialogTitle>{t("dialog.createTitle")}</DialogTitle>
        <DialogDescription>{t("dialog.createDescription")}</DialogDescription>
      </DialogHeader>

      {creditCardAccounts.length === 0 ? (
        <div className="flex flex-col gap-4 rounded-xl border border-dashed border-border bg-muted/20 p-5 text-start">
          <div className="flex items-start gap-3">
            <CreditCardIcon
              className="mt-0.5 size-5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-foreground">
                {t("dialog.noCardsTitle")}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("dialog.noCardsDescription")}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onPress={() => onOpenChange(false)}
            >
              {tCommon("actions.cancel")}
            </Button>
            <Link
              href={`/${locale}/accounts`}
              onClick={() => onOpenChange(false)}
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
            >
              {t("dialog.goToAccounts")}
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
          noValidate
        >
          <Controller
            control={form.control}
            name="accountId"
            render={({ field, fieldState }) => (
              <div className="flex flex-col gap-1.5">
                <Select
                  aria-label={t("dialog.fields.card")}
                  value={field.value}
                  isDisabled={isSubmitting}
                  isInvalid={Boolean(fieldState.error)}
                  className="flex w-full flex-col gap-1.5"
                  onChange={(nextKey) => {
                    if (typeof nextKey === "string") {
                      field.onChange(nextKey);
                      clearRootError();
                    }
                  }}
                >
                  <FieldLabel>{t("dialog.fields.card")}</FieldLabel>
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {creditCardAccounts.map((card) => (
                      <SelectItem
                        key={card.id}
                        id={card.id}
                        textValue={card.name}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="truncate">{card.name}</span>
                          <span className="font-mono text-xs text-muted-foreground tabular-nums">
                            {formatMinorUnitsAsCurrency(
                              card.availableCreditMinorUnits,
                              card.currencyCode,
                              locale,
                            )}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedCard ? (
                  <FieldDescription>
                    {t("dialog.availableCreditHint", {
                      amount: formatMinorUnitsAsCurrency(
                        selectedCard.availableCreditMinorUnits,
                        selectedCard.currencyCode,
                        locale,
                      ),
                    })}
                  </FieldDescription>
                ) : null}
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </div>
            )}
          />

          <Controller
            control={form.control}
            name="description"
            render={({ field, fieldState }) => (
              <TextField
                name={field.name}
                aria-label={t("dialog.fields.description")}
                value={field.value}
                onChange={(nextValue) => {
                  field.onChange(nextValue);
                  clearRootError();
                }}
                onBlur={field.onBlur}
                isInvalid={Boolean(fieldState.error)}
                isDisabled={isSubmitting}
              >
                <FieldLabel>{t("dialog.fields.description")}</FieldLabel>
                <TextInput
                  placeholder={t("dialog.placeholders.description")}
                  maxLength={120}
                />
                {fieldState.error?.message ? (
                  <FieldMessage>{fieldState.error.message}</FieldMessage>
                ) : null}
              </TextField>
            )}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              control={form.control}
              name="amount"
              render={({ field, fieldState }) => (
                <TextField
                  name={field.name}
                  aria-label={t("dialog.fields.totalAmount")}
                  value={field.value}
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
                  isInvalid={
                    Boolean(fieldState.error) || exceedsAvailableCredit
                  }
                  isDisabled={isSubmitting}
                >
                  <FieldLabel>{t("dialog.fields.totalAmount")}</FieldLabel>
                  <InputGroup>
                    <span className="ps-3 font-mono text-xs text-muted-foreground select-none">
                      {currencySymbol}
                    </span>
                    <TextInput
                      inputMode={minorUnits === 0 ? "numeric" : "decimal"}
                      placeholder={sampleExample}
                      dir="ltr"
                      className="font-mono tabular-nums"
                    />
                  </InputGroup>
                  {fieldState.error?.message ? (
                    <FieldMessage>{fieldState.error.message}</FieldMessage>
                  ) : exceedsAvailableCredit ? (
                    <FieldMessage>
                      {t("errors.CREDIT_LIMIT_EXCEEDED")}
                    </FieldMessage>
                  ) : null}
                </TextField>
              )}
            />

            <Controller
              control={form.control}
              name="purchaseDate"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <FieldLabel>{t("dialog.fields.purchaseDate")}</FieldLabel>
                  <DatePicker
                    value={field.value}
                    onChange={(nextDate) => {
                      field.onChange(nextDate);
                      clearRootError();
                    }}
                    locale={locale}
                    ariaLabel={t("dialog.fields.purchaseDate")}
                    isDisabled={isSubmitting}
                  />
                </div>
              )}
            />
          </div>

          <div className="flex flex-col gap-2">
            <FieldLabel>{t("dialog.fields.installments")}</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_INSTALLMENT_COUNTS.map((count) => {
                const isSelected =
                  (watchedTotal ?? "").trim() === String(count);
                return (
                  <Button
                    key={count}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    className="h-8 px-2.5 font-mono text-xs tabular-nums"
                    isDisabled={isSubmitting}
                    onPress={() => {
                      form.setValue("totalInstallments", String(count), {
                        shouldValidate: true,
                        shouldTouch: true,
                      });
                      if (
                        form.formState.touchedFields.paidInstallments ||
                        form.formState.isSubmitted
                      ) {
                        void form.trigger("paidInstallments");
                      }
                      clearRootError();
                    }}
                  >
                    {t("dialog.monthsChip", { count })}
                  </Button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="totalInstallments"
                render={({ field, fieldState }) => (
                  <TextField
                    name={field.name}
                    value={field.value}
                    onChange={(nextValue) => {
                      field.onChange(nextValue);
                      clearRootError();
                    }}
                    onBlur={field.onBlur}
                    isInvalid={Boolean(fieldState.error)}
                    isDisabled={isSubmitting}
                    aria-label={t("dialog.fields.customInstallments")}
                  >
                    <FieldLabel>
                      {t("dialog.fields.customInstallments")}
                    </FieldLabel>
                    <TextInput
                      inputMode="numeric"
                      placeholder="12"
                      maxLength={2}
                      dir="ltr"
                      className="font-mono tabular-nums"
                    />
                    {fieldState.error?.message ? (
                      <FieldMessage>{fieldState.error.message}</FieldMessage>
                    ) : null}
                  </TextField>
                )}
              />

              <Controller
                control={form.control}
                name="paidInstallments"
                render={({ field, fieldState }) => (
                  <TextField
                    name={field.name}
                    aria-label={t("dialog.fields.alreadyPaid")}
                    value={field.value}
                    onChange={(nextValue) => {
                      field.onChange(nextValue);
                      clearRootError();
                    }}
                    onBlur={field.onBlur}
                    isInvalid={Boolean(fieldState.error)}
                    isDisabled={isSubmitting}
                  >
                    <FieldLabel>{t("dialog.fields.alreadyPaid")}</FieldLabel>
                    <TextInput
                      inputMode="numeric"
                      placeholder="0"
                      maxLength={2}
                      dir="ltr"
                      className="font-mono tabular-nums"
                    />
                    {fieldState.error?.message ? (
                      <FieldMessage>{fieldState.error.message}</FieldMessage>
                    ) : (
                      <FieldDescription>
                        {t("dialog.alreadyPaidHint")}
                      </FieldDescription>
                    )}
                  </TextField>
                )}
              />
            </div>
          </div>

          <Controller
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <div className="flex flex-col gap-1.5">
                <Select
                  aria-label={t("dialog.fields.category")}
                  value={field.value}
                  isDisabled={isSubmitting}
                  className="flex w-full flex-col gap-1.5"
                  onChange={(nextKey) => {
                    if (typeof nextKey === "string") {
                      field.onChange(nextKey);
                    }
                  }}
                >
                  <FieldLabel>{t("dialog.fields.category")}</FieldLabel>
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem
                      id={NO_CATEGORY_KEY}
                      textValue={t("dialog.noCategoryOption")}
                    >
                      {t("dialog.noCategoryOption")}
                    </SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} id={cat.id} textValue={cat.name}>
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                cat.color ?? "var(--color-muted-foreground)",
                            }}
                          />
                          <span>{cat.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>{t("dialog.categoryHint")}</FieldDescription>
              </div>
            )}
          />

          {schedulePreview ? (
            <div
              className={cn(
                "flex flex-col gap-2 rounded-xl border p-3.5 text-start",
                exceedsAvailableCredit
                  ? "border-destructive/40 bg-destructive/10"
                  : "border-border bg-muted/30",
              )}
            >
              <p className="text-xs font-medium text-muted-foreground">
                {t("dialog.preview.title")}
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {t("dialog.preview.monthlyInstallment")}
                </span>
                <span className="font-mono text-base font-semibold text-foreground tabular-nums">
                  {formatMinorUnitsAsCurrency(
                    schedulePreview.baseInstallmentMinorUnits,
                    currencyCode,
                    locale,
                  )}
                </span>
              </div>
              {schedulePreview.remainderMinorUnits > 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  {t("dialog.preview.firstWithRemainder", {
                    first: formatMinorUnitsAsCurrency(
                      schedulePreview.firstInstallmentMinorUnits,
                      currencyCode,
                      locale,
                    ),
                  })}
                </p>
              ) : null}
              <div className="flex items-baseline justify-between gap-2 border-t border-border/60 pt-2">
                <span className="text-xs text-muted-foreground">
                  {t("dialog.preview.creditReserved")}
                </span>
                <span
                  className={cn(
                    "font-mono text-sm font-semibold tabular-nums",
                    exceedsAvailableCredit
                      ? "text-destructive"
                      : "text-foreground",
                  )}
                >
                  {formatMinorUnitsAsCurrency(
                    remainingPreviewMinorUnits,
                    currencyCode,
                    locale,
                  )}
                </span>
              </div>
            </div>
          ) : null}

          {rootErrorMessage ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {rootErrorMessage}
            </p>
          ) : null}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              isDisabled={isSubmitting}
              onPress={() => onOpenChange(false)}
            >
              {tCommon("actions.cancel")}
            </Button>
            <Button
              type="submit"
              isDisabled={isSubmitting || exceedsAvailableCredit}
            >
              {isSubmitting ? t("dialog.submitting") : t("dialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
