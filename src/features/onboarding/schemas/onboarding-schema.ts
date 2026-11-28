import { z } from "zod";
import {
  DEFAULT_BUDGET_PRESET_ID,
  isBudgetPresetId,
} from "@/features/onboarding/constants/budget-presets";
import { isCountryCode } from "@/shared/i18n/countries";
import {
  isCurrencyCode,
  MAX_MONEY_MINOR_UNITS,
} from "@/shared/i18n/currencies";
import { LOCALES_SET, type Locale } from "@/shared/i18n/routing";

const ONBOARDING_CYCLE_TYPES = [
  "weekly",
  "biweekly",
  "fortnightly",
  "monthly",
  "custom",
] as const;

export const onboardingInputSchema = z.object({
  countryCode: z.string().refine(isCountryCode, {
    message: "invalid_country",
  }),
  currencyCode: z.string().refine(isCurrencyCode, {
    message: "invalid_currency",
  }),
  monthlyIncomeMinor: z
    .number()
    .int("invalid")
    .positive("non_positive")
    .max(MAX_MONEY_MINOR_UNITS, "too_large"),
  cycleType: z.enum(ONBOARDING_CYCLE_TYPES).default("monthly"),
  locale: z
    .string()
    .refine((value): value is Locale => LOCALES_SET.has(value), {
      message: "invalid_locale",
    })
    .optional(),
  defaultTemplateName: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .default("Default Budget"),
  presetId: z
    .string()
    .refine(isBudgetPresetId, {
      message: "invalid_preset",
    })
    .default(DEFAULT_BUDGET_PRESET_ID),
  categoryNames: z
    .record(z.string(), z.string().trim().min(1).max(80))
    .optional(),
});

export type OnboardingInput = z.infer<typeof onboardingInputSchema>;
