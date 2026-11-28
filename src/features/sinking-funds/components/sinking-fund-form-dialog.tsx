"use client";

import { CheckIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getSampleMonthlyIncomeMinorUnits } from "@/features/onboarding/utils/sample-income";
import type {
  SinkingFundCategoryOptionDto,
  SinkingFundDto,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import {
  createSinkingFundAction,
  updateSinkingFundAction,
} from "@/features/sinking-funds/server/actions";
import {
  ACCENT_COLORS,
  type AccentColor,
  isAccentColor,
} from "@/shared/config/colors";
import {
  type CurrencyCode,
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
import { Radio, RadioGroup } from "@/shared/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

const NO_CATEGORY_KEY = "__none__";

interface SinkingFundFormDialogProps {
  locale: Locale;
  currencyCode: CurrencyCode;
  isOpen: boolean;
  editingFund: SinkingFundDto | null;
  categories: SinkingFundCategoryOptionDto[];
  onOpenChange: (open: boolean) => void;
}

export function SinkingFundFormDialog({
  locale,
  currencyCode,
  isOpen,
  editingFund,
  categories,
  onOpenChange,
}: SinkingFundFormDialogProps) {
  const t = useTranslations("features.sinkingFunds");
  const tCommon = useTranslations("common");
  const tMoney = useTranslations("common.errors.money");
  const router = useRouter();

  const isEditing = editingFund !== null;
  const activeCurrency = editingFund?.currencyCode ?? currencyCode;
  const minorUnits = getCurrencyMinorUnits(activeCurrency);
  const currencySymbol = getCurrencySymbol(activeCurrency, locale);
  const sampleExample = formatMinorUnitsForInput(
    getSampleMonthlyIncomeMinorUnits(activeCurrency, minorUnits),
    minorUnits,
    locale,
  );

  const [name, setName] = useState("");
  const [targetAmountInput, setTargetAmountInput] = useState("");
  const [targetDate, setTargetDate] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>(NO_CATEGORY_KEY);
  const [color, setColor] = useState<AccentColor | null>(null);

  const [nameTouched, setNameTouched] = useState(false);
  const [amountTouched, setAmountTouched] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setNameTouched(false);
    setAmountTouched(false);
    setHasAttemptedSubmit(false);
    setFormError(null);

    if (editingFund) {
      const editMinorUnits = getCurrencyMinorUnits(editingFund.currencyCode);
      setName(editingFund.name);
      setTargetAmountInput(
        formatMinorUnitsForInput(
          editingFund.targetAmountMinorUnits,
          editMinorUnits,
          locale,
        ),
      );
      setTargetDate(editingFund.targetDate ?? "");
      setCategoryId(editingFund.categoryId ?? NO_CATEGORY_KEY);
      setColor(editingFund.color);
      return;
    }

    setName("");
    setTargetAmountInput("");
    setTargetDate("");
    setCategoryId(NO_CATEGORY_KEY);
    setColor(null);
  }, [isOpen, editingFund, locale]);

  const trimmedName = name.trim();
  const nameErrorKey =
    trimmedName.length === 0
      ? "name_required"
      : trimmedName.length > 80
        ? "name_too_long"
        : null;
  const visibleNameError =
    nameErrorKey && (nameTouched || hasAttemptedSubmit) ? nameErrorKey : null;

  const parsedTargetAmount = parseMoneyInputToMinorUnits(
    targetAmountInput,
    minorUnits,
    locale,
    { allowZero: false },
  );

  const visibleAmountError: MoneyParseError | null = parsedTargetAmount.ok
    ? null
    : isHardMoneyParseError(parsedTargetAmount) ||
        amountTouched ||
        hasAttemptedSubmit
      ? parsedTargetAmount.error
      : null;

  function resolveMoneyError(error: MoneyParseError): string {
    if (error === "invalid") {
      return tMoney("invalid", { example: sampleExample });
    }
    if (error === "no_decimals_allowed") {
      return tMoney("no_decimals_allowed", { currencyCode: activeCurrency });
    }
    if (error === "too_many_decimals") {
      return tMoney("too_many_decimals", {
        currencyCode: activeCurrency,
        minorUnits,
      });
    }
    return tMoney(error);
  }

  const hasValidationError = nameErrorKey !== null || !parsedTargetAmount.ok;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setHasAttemptedSubmit(true);
    setFormError(null);

    if (hasValidationError || !parsedTargetAmount.ok) {
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: trimmedName,
        targetAmountMinorUnits: parsedTargetAmount.minorUnitsAmount,
        targetDate: targetDate.length > 0 ? targetDate : null,
        categoryId: categoryId === NO_CATEGORY_KEY ? null : categoryId,
        color,
      };

      const result =
        isEditing && editingFund
          ? await updateSinkingFundAction(editingFund.id, payload)
          : await createSinkingFundAction(payload);

      if (!result.ok) {
        setFormError(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.save_failed"),
        );
        return;
      }

      toast.success(
        isEditing ? t("toast.updatedTitle") : t("toast.createdTitle"),
        {
          description: isEditing
            ? t("toast.updatedDescription", { name: trimmedName })
            : t("toast.createdDescription", { name: trimmedName }),
        },
      );
      onOpenChange(false);
      router.refresh();
    } catch {
      setFormError(t("errors.save_failed"));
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
        <DialogTitle>
          {isEditing ? t("fundDialog.editTitle") : t("fundDialog.createTitle")}
        </DialogTitle>
        <DialogDescription>
          {isEditing
            ? t("fundDialog.editDescription")
            : t("fundDialog.createDescription")}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <TextField
          name="name"
          aria-label={t("fundDialog.fields.name")}
          value={name}
          isRequired
          isDisabled={isSubmitting}
          isInvalid={visibleNameError !== null}
          onChange={(nextValue) => {
            setName(nextValue);
            setFormError(null);
          }}
          onBlur={() => setNameTouched(true)}
        >
          <FieldLabel>{t("fundDialog.fields.name")}</FieldLabel>
          <TextInput
            placeholder={t("fundDialog.placeholders.name")}
            maxLength={80}
          />
          {visibleNameError ? (
            <FieldMessage>{t(`errors.${visibleNameError}`)}</FieldMessage>
          ) : null}
        </TextField>

        <TextField
          name="targetAmount"
          aria-label={t("fundDialog.fields.targetAmount")}
          value={targetAmountInput}
          isRequired
          isDisabled={isSubmitting}
          isInvalid={visibleAmountError !== null}
          onChange={(nextValue) => {
            setTargetAmountInput(nextValue);
            setFormError(null);
          }}
          onBlur={() => {
            setAmountTouched(true);
            if (parsedTargetAmount.ok) {
              setTargetAmountInput(
                formatMinorUnitsForInput(
                  parsedTargetAmount.minorUnitsAmount,
                  minorUnits,
                  locale,
                ),
              );
            }
          }}
        >
          <FieldLabel>{t("fundDialog.fields.targetAmount")}</FieldLabel>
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
              {activeCurrency}
            </span>
          </InputGroup>
          {parsedTargetAmount.ok ? (
            <FieldDescription>
              {t("fundDialog.targetPreview", {
                formatted: formatMinorUnitsAsCurrency(
                  parsedTargetAmount.minorUnitsAmount,
                  activeCurrency,
                  locale,
                ),
              })}
            </FieldDescription>
          ) : null}
          {visibleAmountError ? (
            <FieldMessage>{resolveMoneyError(visibleAmountError)}</FieldMessage>
          ) : null}
        </TextField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <FieldLabel>{t("fundDialog.fields.targetDate")}</FieldLabel>
              {targetDate.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 gap-1 px-1.5 text-xs text-muted-foreground"
                  isDisabled={isSubmitting}
                  onPress={() => setTargetDate("")}
                >
                  <XIcon className="size-3" aria-hidden="true" />
                  <span>{t("fundDialog.clearDate")}</span>
                </Button>
              ) : null}
            </div>
            <DatePicker
              value={targetDate}
              onChange={setTargetDate}
              locale={locale}
              placeholder={t("fundDialog.placeholders.targetDate")}
              ariaLabel={t("fundDialog.fields.targetDate")}
              isDisabled={isSubmitting}
            />
            <FieldDescription>
              {t("fundDialog.targetDateHint")}
            </FieldDescription>
          </div>

          <div className="flex flex-col gap-1.5">
            <Select
              aria-label={t("fundDialog.fields.category")}
              value={categoryId}
              isDisabled={isSubmitting}
              className="w-full"
              onChange={(nextKey) => {
                if (typeof nextKey === "string") {
                  setCategoryId(nextKey);
                }
              }}
            >
              <FieldLabel>{t("fundDialog.fields.category")}</FieldLabel>
              <SelectTrigger className="mt-1.5 h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                <SelectItem
                  id={NO_CATEGORY_KEY}
                  textValue={t("fundDialog.noCategoryOption")}
                >
                  {t("fundDialog.noCategoryOption")}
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
                      <span className="truncate">{cat.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <RadioGroup
          orientation="horizontal"
          value={color ?? "default"}
          isDisabled={isSubmitting}
          onChange={(nextValue) => {
            if (nextValue === "default") {
              setColor(null);
              return;
            }
            if (isAccentColor(nextValue)) {
              setColor(nextValue);
            }
          }}
        >
          <FieldLabel>{t("fundDialog.fields.color")}</FieldLabel>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Radio
              value="default"
              aria-label={t("fundDialog.colorDefault")}
              className="group flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-muted text-muted-foreground transition-transform data-focus-visible:ring-2 data-focus-visible:ring-ring data-selected:scale-110 data-selected:border-foreground data-selected:ring-2 data-selected:ring-foreground/20"
            >
              <span className="sr-only">{t("fundDialog.colorDefault")}</span>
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

        {formError ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {formError}
          </p>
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
          <Button
            type="submit"
            size="lg"
            isDisabled={isSubmitting || hasValidationError}
          >
            {isSubmitting
              ? t("fundDialog.saving")
              : isEditing
                ? tCommon("actions.save")
                : t("fundDialog.create")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
