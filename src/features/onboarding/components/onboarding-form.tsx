"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { BudgetPresetSelector } from "@/features/onboarding/components/budget-preset-selector";
import { CountryCurrencySelector } from "@/features/onboarding/components/country-currency-selector";
import { MonthlyIncomeField } from "@/features/onboarding/components/monthly-income-field";
import {
  type BudgetPresetId,
  DEFAULT_BUDGET_PRESET_ID,
  getBudgetPresetById,
} from "@/features/onboarding/constants/budget-presets";
import { onboardingInputSchema } from "@/features/onboarding/schemas/onboarding-schema";
import type {
  LocalizedCountryOption,
  SupportedCountryCode,
} from "@/shared/i18n/countries";
import {
  type CurrencyCode,
  formatMinorUnitsForInput,
  isHardMoneyParseError,
  type MoneyParseError,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { FieldMessage } from "@/shared/ui/field";
import {
  Stepper,
  StepperActions,
  StepperContent,
  StepperHeader,
  StepperItem,
} from "@/shared/ui/stepper";

interface OnboardingFormProps {
  locale: Locale;
  initialCountryCode: SupportedCountryCode;
  initialCurrencyCode: CurrencyCode;
  countryOptions: LocalizedCountryOption[];
}

const ONBOARDING_STEPS = ["profile", "budget"] as const;
const LAST_STEP = ONBOARDING_STEPS.length - 1;

export function OnboardingForm({
  locale,
  initialCountryCode,
  initialCurrencyCode,
  countryOptions,
}: OnboardingFormProps) {
  const t = useTranslations("features.onboarding");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const optionByCode = new Map<SupportedCountryCode, LocalizedCountryOption>(
    countryOptions.map((option) => [option.countryCode, option]),
  );

  const [currentStep, setCurrentStep] = useState<number>(0);
  const [selectedCountryCode, setSelectedCountryCode] =
    useState<SupportedCountryCode>(initialCountryCode);
  const [incomeInput, setIncomeInput] = useState<string>("");
  const [selectedPresetId, setSelectedPresetId] = useState<BudgetPresetId>(
    DEFAULT_BUDGET_PRESET_ID,
  );
  const [isIncomeTouched, setIsIncomeTouched] = useState<boolean>(false);
  const [hasAttemptedStep1, setHasAttemptedStep1] = useState<boolean>(false);
  const [countryError, setCountryError] = useState<string | null>(null);
  const [presetError, setPresetError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const selectedOption = optionByCode.get(selectedCountryCode);
  const currencyCode = selectedOption?.currencyCode ?? initialCurrencyCode;
  const minorUnits = selectedOption?.minorUnits ?? 2;
  const currencySymbol = selectedOption?.currencySymbol ?? currencyCode;

  const parsedIncome = parseMoneyInputToMinorUnits(
    incomeInput,
    minorUnits,
    locale,
  );

  const visibleIncomeError: MoneyParseError | null = parsedIncome.ok
    ? null
    : isHardMoneyParseError(parsedIncome) ||
        isIncomeTouched ||
        hasAttemptedStep1
      ? parsedIncome.error
      : null;

  const isStep1Valid =
    selectedOption !== undefined &&
    parsedIncome.ok &&
    countryError === null &&
    visibleIncomeError === null;

  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === LAST_STEP;

  const stepValidity: Record<number, boolean> = {
    0: isStep1Valid,
    1: isStep1Valid && presetError === null,
  };

  const canProceed = stepValidity[currentStep] ?? false;

  function handleSelectCountry(nextCode: SupportedCountryCode) {
    const nextOption = optionByCode.get(nextCode);
    if (!nextOption) {
      return;
    }

    setSelectedCountryCode(nextOption.countryCode);
    setCountryError(null);
    setFormError(null);
  }

  function handleIncomeChange(nextValue: string) {
    setIncomeInput(nextValue);
    setFormError(null);
  }

  function handleIncomeBlur() {
    setIsIncomeTouched(true);
    if (parsedIncome.ok) {
      setIncomeInput(
        formatMinorUnitsForInput(
          parsedIncome.minorUnitsAmount,
          minorUnits,
          locale,
        ),
      );
    }
  }

  function handleNextStep() {
    setFormError(null);

    if (currentStep === 0) {
      setHasAttemptedStep1(true);
      if (!selectedOption) {
        setCountryError(t("errors.invalid_country"));
        return;
      }
      if (!parsedIncome.ok) return;
    }

    setCurrentStep((prev) => Math.min(prev + 1, LAST_STEP));
  }

  function handleBackStep() {
    setFormError(null);
    setPresetError(null);
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (currentStep !== LAST_STEP) {
      handleNextStep();
      return;
    }

    setFormError(null);
    setPresetError(null);

    if (!selectedOption || !parsedIncome.ok || isSubmitting) {
      setCurrentStep(0);
      setHasAttemptedStep1(true);
      return;
    }

    const activePreset = getBudgetPresetById(selectedPresetId);
    const categoryNames = Object.fromEntries(
      activePreset.items.map((item) => [
        item.id,
        t(`presets.items.${activePreset.id}.items.${item.id}.name`),
      ]),
    );

    const payload = {
      countryCode: selectedOption.countryCode,
      currencyCode: selectedOption.currencyCode,
      monthlyIncomeMinor: parsedIncome.minorUnitsAmount,
      cycleType: "monthly" as const,
      locale,
      defaultTemplateName: t(`presets.items.${activePreset.id}.name`),
      presetId: activePreset.id,
      categoryNames,
    };

    const validated = onboardingInputSchema.safeParse(payload);
    if (!validated.success) {
      setFormError(t("errors.save_failed"));
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/v1/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.data),
      });

      if (response.status === 401) {
        setFormError(tCommon("errors.unauthorized"));
        router.push("/login");
        return;
      }

      if (!response.ok) {
        setFormError(t("errors.save_failed"));
        return;
      }

      toast.success(t("toast.successTitle"), {
        description: t("toast.successDescription", {
          currency: selectedOption.currencyCode,
        }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setFormError(t("errors.save_failed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader className="gap-2 text-start">
        <span className="inline-flex w-fit items-center rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          {t("header.badge")}
        </span>
        <CardTitle className="text-2xl tracking-tight">
          {t("header.title")}
        </CardTitle>
        <CardDescription>{t("header.subtitle")}</CardDescription>
      </CardHeader>

      <CardContent>
        <Stepper
          value={currentStep}
          onValueChange={(step) => {
            if (!isSubmitting) setCurrentStep(step);
          }}
        >
          <StepperHeader label={t("stepper.ariaLabel")}>
            {ONBOARDING_STEPS.map((stepKey, index) => (
              <StepperItem
                key={stepKey}
                value={index}
                title={t(`stepper.steps.${stepKey}.title`)}
                subtitle={t(`stepper.steps.${stepKey}.subtitle`)}
              />
            ))}
          </StepperHeader>

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-6"
            noValidate
          >
            <StepperContent value={0}>
              <CountryCurrencySelector
                countryOptions={countryOptions}
                selectedCountryCode={selectedCountryCode}
                selectedOption={selectedOption}
                error={countryError}
                onSelectCountry={handleSelectCountry}
              />

              <MonthlyIncomeField
                locale={locale}
                currencyCode={currencyCode}
                currencySymbol={currencySymbol}
                minorUnits={minorUnits}
                value={incomeInput}
                parsedIncome={parsedIncome}
                error={visibleIncomeError}
                onChange={handleIncomeChange}
                onBlur={handleIncomeBlur}
              />
            </StepperContent>

            <StepperContent value={1}>
              <BudgetPresetSelector
                locale={locale}
                currencyCode={currencyCode}
                incomeMinorUnits={
                  parsedIncome.ok ? parsedIncome.minorUnitsAmount : 0
                }
                selectedPresetId={selectedPresetId}
                error={presetError}
                onSelectPreset={(presetId) => {
                  setSelectedPresetId(presetId);
                  setPresetError(null);
                  setFormError(null);
                }}
              />
            </StepperContent>

            {formError ? <FieldMessage>{formError}</FieldMessage> : null}

            <StepperActions
              hideBack={isFirstStep}
              backLabel={tCommon("actions.back")}
              nextLabel={
                isLastStep ? t("actions.finish") : tCommon("actions.next")
              }
              pendingLabel={t("actions.submitting")}
              nextType={isLastStep ? "submit" : "button"}
              isPending={isSubmitting}
              isNextDisabled={!canProceed}
              onBack={handleBackStep}
              onNext={isLastStep ? undefined : handleNextStep}
            />
          </form>
        </Stepper>
      </CardContent>
    </Card>
  );
}
