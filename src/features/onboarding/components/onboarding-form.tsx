"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BudgetPresetSelector } from "@/features/onboarding/components/budget-preset-selector";
import { CountryCurrencySelector } from "@/features/onboarding/components/country-currency-selector";
import { MonthlyIncomeField } from "@/features/onboarding/components/monthly-income-field";
import {
  type BudgetPresetId,
  DEFAULT_BUDGET_PRESET_ID,
  getBudgetPresetById,
  isBudgetPresetId,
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

interface OnboardingFormValues {
  countryCode: SupportedCountryCode;
  incomeInput: string;
  presetId: BudgetPresetId;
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

  const optionByCode = useMemo(
    () =>
      new Map<SupportedCountryCode, LocalizedCountryOption>(
        countryOptions.map((option) => [option.countryCode, option]),
      ),
    [countryOptions],
  );

  const [currentStep, setCurrentStep] = useState<number>(0);

  const formSchema = useMemo(
    () =>
      z
        .object({
          countryCode: z.custom<SupportedCountryCode>(
            (value) =>
              typeof value === "string" &&
              optionByCode.has(value as SupportedCountryCode),
            { error: t("errors.invalid_country") },
          ),
          incomeInput: z.string(),
          presetId: z.custom<BudgetPresetId>(
            (value) => typeof value === "string" && isBudgetPresetId(value),
          ),
        })
        .superRefine((values, ctx) => {
          const option = optionByCode.get(values.countryCode);
          const resolvedMinorUnits = option?.minorUnits ?? 2;
          const parsed = parseMoneyInputToMinorUnits(
            values.incomeInput,
            resolvedMinorUnits,
            locale,
          );
          if (!parsed.ok) {
            ctx.addIssue({
              code: "custom",
              path: ["incomeInput"],
              message: parsed.error,
            });
          }
        }),
    [locale, optionByCode, t],
  );

  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      countryCode: initialCountryCode,
      incomeInput: "",
      presetId: DEFAULT_BUDGET_PRESET_ID,
    },
    mode: "onTouched",
  });

  const watchedCountryCode = useWatch({
    control: form.control,
    name: "countryCode",
  });
  const watchedIncomeInput = useWatch({
    control: form.control,
    name: "incomeInput",
  });

  const selectedOption = optionByCode.get(
    watchedCountryCode ?? initialCountryCode,
  );
  const currencyCode = selectedOption?.currencyCode ?? initialCurrencyCode;
  const minorUnits = selectedOption?.minorUnits ?? 2;
  const currencySymbol = selectedOption?.currencySymbol ?? currencyCode;

  const parsedIncome = parseMoneyInputToMinorUnits(
    watchedIncomeInput ?? "",
    minorUnits,
    locale,
  );

  const isSubmitting = form.formState.isSubmitting;
  const rootErrorMessage = form.formState.errors.root?.message;

  const isStep1Valid = selectedOption !== undefined && parsedIncome.ok;
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === LAST_STEP;

  const stepValidity: Record<number, boolean> = {
    0: isStep1Valid,
    1: isStep1Valid,
  };
  const canProceed = stepValidity[currentStep] ?? false;

  function clearRootError() {
    if (form.formState.errors.root) {
      form.clearErrors("root");
    }
  }

  async function handleNextStep() {
    clearRootError();
    if (currentStep === 0) {
      const validStep1 = await form.trigger(["countryCode", "incomeInput"]);
      if (!validStep1) {
        return;
      }
    }
    setCurrentStep((prev) => Math.min(prev + 1, LAST_STEP));
  }

  function handleBackStep() {
    clearRootError();
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }

  async function onSubmit(values: OnboardingFormValues) {
    if (currentStep !== LAST_STEP) {
      await handleNextStep();
      return;
    }

    clearRootError();
    const targetOption = optionByCode.get(values.countryCode);
    const parsed = parseMoneyInputToMinorUnits(
      values.incomeInput,
      targetOption?.minorUnits ?? 2,
      locale,
    );

    if (!targetOption || !parsed.ok) {
      setCurrentStep(0);
      await form.trigger(["countryCode", "incomeInput"]);
      return;
    }

    const activePreset = getBudgetPresetById(values.presetId);
    const categoryNames = Object.fromEntries(
      activePreset.items.map((item) => [
        item.id,
        t(`presets.items.${activePreset.id}.items.${item.id}.name`),
      ]),
    );

    const payload = {
      countryCode: targetOption.countryCode,
      currencyCode: targetOption.currencyCode,
      monthlyIncomeMinor: parsed.minorUnitsAmount,
      cycleType: "monthly" as const,
      locale,
      defaultTemplateName: t(`presets.items.${activePreset.id}.name`),
      presetId: activePreset.id,
      categoryNames,
    };

    const validated = onboardingInputSchema.safeParse(payload);
    if (!validated.success) {
      form.setError("root", {
        type: "validation",
        message: t("errors.save_failed"),
      });
      return;
    }

    try {
      const response = await fetch("/api/v1/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.data),
      });

      if (response.status === 401) {
        form.setError("root", {
          type: "server",
          message: tCommon("errors.unauthorized"),
        });
        router.push("/login");
        return;
      }

      if (!response.ok) {
        form.setError("root", {
          type: "server",
          message: t("errors.save_failed"),
        });
        return;
      }

      toast.success(t("toast.successTitle"), {
        description: t("toast.successDescription", {
          currency: targetOption.currencyCode,
        }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      form.setError("root", {
        type: "server",
        message: t("errors.save_failed"),
      });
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
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-6"
            noValidate
          >
            <StepperContent value={0}>
              <Controller
                control={form.control}
                name="countryCode"
                render={({ field, fieldState }) => (
                  <CountryCurrencySelector
                    countryOptions={countryOptions}
                    selectedCountryCode={field.value}
                    selectedOption={selectedOption}
                    error={fieldState.error?.message ?? null}
                    onSelectCountry={(nextCode) => {
                      field.onChange(nextCode);
                      clearRootError();
                      if (
                        form.formState.touchedFields.incomeInput ||
                        form.formState.isSubmitted
                      ) {
                        void form.trigger("incomeInput");
                      }
                    }}
                  />
                )}
              />

              <Controller
                control={form.control}
                name="incomeInput"
                render={({ field, fieldState }) => {
                  const visibleIncomeError: MoneyParseError | null =
                    parsedIncome.ok
                      ? null
                      : isHardMoneyParseError(parsedIncome)
                        ? parsedIncome.error
                        : fieldState.error
                          ? (fieldState.error.message as MoneyParseError)
                          : null;

                  return (
                    <MonthlyIncomeField
                      locale={locale}
                      currencyCode={currencyCode}
                      currencySymbol={currencySymbol}
                      minorUnits={minorUnits}
                      value={field.value}
                      parsedIncome={parsedIncome}
                      error={visibleIncomeError}
                      onChange={(nextValue) => {
                        field.onChange(nextValue);
                        clearRootError();
                      }}
                      onBlur={() => {
                        field.onBlur();
                        if (parsedIncome.ok) {
                          field.onChange(
                            formatMinorUnitsForInput(
                              parsedIncome.minorUnitsAmount,
                              minorUnits,
                              locale,
                            ),
                          );
                        }
                      }}
                    />
                  );
                }}
              />
            </StepperContent>

            <StepperContent value={1}>
              <Controller
                control={form.control}
                name="presetId"
                render={({ field, fieldState }) => (
                  <BudgetPresetSelector
                    locale={locale}
                    currencyCode={currencyCode}
                    incomeMinorUnits={
                      parsedIncome.ok ? parsedIncome.minorUnitsAmount : 0
                    }
                    selectedPresetId={field.value}
                    error={fieldState.error?.message ?? null}
                    onSelectPreset={(presetId) => {
                      field.onChange(presetId);
                      clearRootError();
                    }}
                  />
                )}
              />
            </StepperContent>

            {rootErrorMessage ? (
              <FieldMessage>{rootErrorMessage}</FieldMessage>
            ) : null}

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
              onNext={isLastStep ? undefined : () => void handleNextStep()}
            />
          </form>
        </Stepper>
      </CardContent>
    </Card>
  );
}
