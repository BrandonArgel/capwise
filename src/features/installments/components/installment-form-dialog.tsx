"use client";

import { CreditCardIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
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
  isHardMoneyParseError,
  type MoneyParseError,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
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

  const [accountId, setAccountId] = useState<string>(
    creditCardAccounts[0]?.id ?? "",
  );
  const [categoryId, setCategoryId] = useState<string>(NO_CATEGORY_KEY);
  const [description, setDescription] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [totalInstallmentsInput, setTotalInstallmentsInput] = useState("12");
  const [paidInstallmentsInput, setPaidInstallmentsInput] = useState("0");
  const [purchaseDate, setPurchaseDate] = useState(() => getTodayUtcIsoDate());

  const [descriptionTouched, setDescriptionTouched] = useState(false);
  const [amountTouched, setAmountTouched] = useState(false);
  const [installmentsTouched, setInstallmentsTouched] = useState(false);
  const [paidTouched, setPaidTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setAccountId(creditCardAccounts[0]?.id ?? "");
    setCategoryId(NO_CATEGORY_KEY);
    setDescription("");
    setAmountInput("");
    setTotalInstallmentsInput("12");
    setPaidInstallmentsInput("0");
    setPurchaseDate(getTodayUtcIsoDate());
    setDescriptionTouched(false);
    setAmountTouched(false);
    setInstallmentsTouched(false);
    setPaidTouched(false);
    setFormError(null);
  }, [isOpen, creditCardAccounts]);

  const selectedCard =
    creditCardAccounts.find((card) => card.id === accountId) ??
    creditCardAccounts[0] ??
    null;

  const currencyCode = selectedCard?.currencyCode ?? DEFAULT_CURRENCY_CODE;
  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const currencySymbol = getCurrencySymbol(currencyCode, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(currencyCode, minorUnits),
    minorUnits,
    locale,
  );

  const trimmedDescription = description.trim();
  const descriptionError =
    descriptionTouched && trimmedDescription.length === 0
      ? t("errors.description_required")
      : descriptionTouched && trimmedDescription.length > 120
        ? t("errors.description_too_long")
        : null;

  const parsedAmount = parseMoneyInputToMinorUnits(
    amountInput,
    minorUnits,
    locale,
  );

  function mapMoneyError(error: MoneyParseError): string {
    return tMoney(error);
  }

  const amountError =
    amountTouched && !parsedAmount.ok
      ? mapMoneyError(parsedAmount.error)
      : amountTouched && parsedAmount.ok && parsedAmount.minorUnitsAmount <= 0
        ? tMoney("non_positive")
        : null;

  const parsedTotalInstallments = /^\d{1,2}$/.test(
    totalInstallmentsInput.trim(),
  )
    ? Number.parseInt(totalInstallmentsInput.trim(), 10)
    : Number.NaN;

  const installmentsError =
    installmentsTouched &&
    (Number.isNaN(parsedTotalInstallments) ||
      parsedTotalInstallments < MIN_INSTALLMENTS ||
      parsedTotalInstallments > MAX_INSTALLMENTS)
      ? t("errors.invalid_installments", {
          min: MIN_INSTALLMENTS,
          max: MAX_INSTALLMENTS,
        })
      : null;

  const parsedPaidInstallments = /^\d{1,2}$/.test(paidInstallmentsInput.trim())
    ? Number.parseInt(paidInstallmentsInput.trim(), 10)
    : Number.NaN;

  const paidError =
    paidTouched &&
    (Number.isNaN(parsedPaidInstallments) ||
      parsedPaidInstallments < 0 ||
      (!Number.isNaN(parsedTotalInstallments) &&
        parsedPaidInstallments >= parsedTotalInstallments))
      ? t("errors.invalid_paid_installments")
      : null;

  const canPreviewSchedule =
    parsedAmount.ok &&
    parsedAmount.minorUnitsAmount > 0 &&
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
        parsedAmount.minorUnitsAmount,
        parsedTotalInstallments,
      )
    : null;

  const remainingPreviewMinorUnits = canPreviewSchedule
    ? computeRemainingAmountMinorUnits(
        parsedAmount.minorUnitsAmount,
        parsedTotalInstallments,
        validPaidCount,
      )
    : 0;

  const exceedsAvailableCredit =
    selectedCard !== null &&
    remainingPreviewMinorUnits > selectedCard.availableCreditMinorUnits;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDescriptionTouched(true);
    setAmountTouched(true);
    setInstallmentsTouched(true);
    setPaidTouched(true);
    setFormError(null);

    if (!selectedCard) {
      setFormError(t("errors.no_credit_cards"));
      return;
    }

    if (trimmedDescription.length === 0 || trimmedDescription.length > 120) {
      return;
    }

    if (!parsedAmount.ok || parsedAmount.minorUnitsAmount <= 0) {
      return;
    }

    if (
      Number.isNaN(parsedTotalInstallments) ||
      parsedTotalInstallments < MIN_INSTALLMENTS ||
      parsedTotalInstallments > MAX_INSTALLMENTS
    ) {
      return;
    }

    if (
      Number.isNaN(parsedPaidInstallments) ||
      parsedPaidInstallments < 0 ||
      parsedPaidInstallments >= parsedTotalInstallments
    ) {
      return;
    }

    if (remainingPreviewMinorUnits > selectedCard.availableCreditMinorUnits) {
      setFormError(t("errors.CREDIT_LIMIT_EXCEEDED"));
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await createInstallmentPlanAction({
        accountId: selectedCard.id,
        categoryId: categoryId === NO_CATEGORY_KEY ? null : categoryId,
        description: trimmedDescription,
        totalAmountMinorUnits: parsedAmount.minorUnitsAmount,
        totalInstallments: parsedTotalInstallments,
        paidInstallments: parsedPaidInstallments,
        purchaseDate,
      });

      if (!result.ok) {
        if (result.errorCode === "CREDIT_LIMIT_EXCEEDED") {
          setFormError(t("errors.CREDIT_LIMIT_EXCEEDED"));
        } else if (result.errorCode === "UNAUTHORIZED") {
          setFormError(tCommon("errors.unauthorized"));
        } else {
          setFormError(t("errors.create_failed"));
        }
        return;
      }

      toast.success(t("toast.createdTitle"), {
        description: t("toast.createdDescription", {
          description: trimmedDescription,
          count: parsedTotalInstallments,
        }),
      });
      onOpenChange(false);
      router.refresh();
    } catch {
      setFormError(t("errors.create_failed"));
    } finally {
      setIsSubmitting(false);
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
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <Select
              aria-label={t("dialog.fields.card")}
              value={accountId}
              isDisabled={isSubmitting}
              className="w-full"
              onChange={(nextKey) => {
                if (typeof nextKey === "string") {
                  setAccountId(nextKey);
                  setFormError(null);
                }
              }}
            >
              <FieldLabel>{t("dialog.fields.card")}</FieldLabel>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {creditCardAccounts.map((card) => (
                  <SelectItem key={card.id} id={card.id} textValue={card.name}>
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
          </div>

          <TextField
            aria-label={t("dialog.fields.description")}
            value={description}
            onChange={(nextValue) => {
              setDescription(nextValue);
              setFormError(null);
            }}
            onBlur={() => setDescriptionTouched(true)}
            isInvalid={descriptionError !== null}
            isDisabled={isSubmitting}
          >
            <FieldLabel>{t("dialog.fields.description")}</FieldLabel>
            <TextInput
              placeholder={t("dialog.placeholders.description")}
              maxLength={120}
            />
            {descriptionError ? (
              <FieldMessage>{descriptionError}</FieldMessage>
            ) : null}
          </TextField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              aria-label={t("dialog.fields.totalAmount")}
              value={amountInput}
              onChange={(nextValue) => {
                setAmountInput(nextValue);
                setFormError(null);
              }}
              onBlur={() => setAmountTouched(true)}
              isInvalid={
                amountError !== null ||
                (amountInput.trim().length > 0 &&
                  isHardMoneyParseError(parsedAmount)) ||
                exceedsAvailableCredit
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
                  className="font-mono tabular-nums"
                />
              </InputGroup>
              {amountError ? (
                <FieldMessage>{amountError}</FieldMessage>
              ) : exceedsAvailableCredit ? (
                <FieldMessage>{t("errors.CREDIT_LIMIT_EXCEEDED")}</FieldMessage>
              ) : null}
            </TextField>

            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t("dialog.fields.purchaseDate")}</FieldLabel>
              <DatePicker
                value={purchaseDate}
                onChange={setPurchaseDate}
                locale={locale}
                ariaLabel={t("dialog.fields.purchaseDate")}
                isDisabled={isSubmitting}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <FieldLabel>{t("dialog.fields.installments")}</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_INSTALLMENT_COUNTS.map((count) => {
                const isSelected =
                  totalInstallmentsInput.trim() === String(count);
                return (
                  <Button
                    key={count}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    className="h-8 px-2.5 font-mono text-xs tabular-nums"
                    isDisabled={isSubmitting}
                    onPress={() => {
                      setTotalInstallmentsInput(String(count));
                      setInstallmentsTouched(true);
                      setFormError(null);
                    }}
                  >
                    {t("dialog.monthsChip", { count })}
                  </Button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <TextField
                value={totalInstallmentsInput}
                onChange={(nextValue) => {
                  setTotalInstallmentsInput(nextValue);
                  setFormError(null);
                }}
                onBlur={() => setInstallmentsTouched(true)}
                isInvalid={installmentsError !== null}
                isDisabled={isSubmitting}
                aria-label={t("dialog.fields.customInstallments")}
              >
                <FieldLabel>{t("dialog.fields.customInstallments")}</FieldLabel>
                <TextInput
                  inputMode="numeric"
                  placeholder="12"
                  maxLength={2}
                  className="font-mono tabular-nums"
                />
                {installmentsError ? (
                  <FieldMessage>{installmentsError}</FieldMessage>
                ) : null}
              </TextField>

              <TextField
                aria-label={t("dialog.fields.alreadyPaid")}
                value={paidInstallmentsInput}
                onChange={(nextValue) => {
                  setPaidInstallmentsInput(nextValue);
                  setFormError(null);
                }}
                onBlur={() => setPaidTouched(true)}
                isInvalid={paidError !== null}
                isDisabled={isSubmitting}
              >
                <FieldLabel>{t("dialog.fields.alreadyPaid")}</FieldLabel>
                <TextInput
                  inputMode="numeric"
                  placeholder="0"
                  maxLength={2}
                  className="font-mono tabular-nums"
                />
                {paidError ? (
                  <FieldMessage>{paidError}</FieldMessage>
                ) : (
                  <FieldDescription>
                    {t("dialog.alreadyPaidHint")}
                  </FieldDescription>
                )}
              </TextField>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Select
              aria-label={t("dialog.fields.category")}
              value={categoryId}
              isDisabled={isSubmitting}
              className="w-full"
              onChange={(nextKey) => {
                if (typeof nextKey === "string") {
                  setCategoryId(nextKey);
                }
              }}
            >
              <FieldLabel>{t("dialog.fields.category")}</FieldLabel>
              <SelectTrigger className="w-full">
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

          {formError ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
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
