import { z } from "zod";
import {
  getTodayUtcIsoDate,
  ISO_DATE_REGEX,
  isValidIsoCalendarDate,
} from "@/features/transactions/schemas/expense-schema";
import { ACCENT_COLOR_KEYS, type AccentColor } from "@/shared/config/colors";
import {
  type CurrencyCode,
  MAX_MONEY_MINOR_UNITS,
} from "@/shared/i18n/currencies";

const SINKING_FUND_ENTRY_TYPES = ["contribution", "withdrawal"] as const;
export type SinkingFundEntryType = (typeof SINKING_FUND_ENTRY_TYPES)[number];

const fundNameSchema = z
  .string()
  .trim()
  .min(1, { error: "name_required" })
  .max(80, { error: "name_too_long" });

const fundTargetAmountSchema = z
  .number()
  .int({ error: "invalid_amount" })
  .min(1, { error: "amount_positive" })
  .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" });

const optionalTargetDateSchema = z
  .string()
  .regex(ISO_DATE_REGEX, { error: "invalid_date" })
  .refine(isValidIsoCalendarDate, { error: "invalid_date" })
  .nullable()
  .optional();

export const createSinkingFundSchema = z.object({
  name: fundNameSchema,
  targetAmountMinorUnits: fundTargetAmountSchema,
  targetDate: optionalTargetDateSchema,
  categoryId: z.uuid({ error: "invalid_category" }).nullable().optional(),
  color: z.enum(ACCENT_COLOR_KEYS).nullable().optional(),
});

export const updateSinkingFundSchema = createSinkingFundSchema;

export const sinkingFundIdSchema = z.object({
  fundId: z.uuid({ error: "invalid_fund_id" }),
});

export const sinkingFundEntryIdSchema = z.object({
  entryId: z.uuid({ error: "invalid_entry_id" }),
});

export const recordSinkingFundEntrySchema = z.object({
  sinkingFundId: z.uuid({ error: "invalid_fund_id" }),
  type: z.enum(SINKING_FUND_ENTRY_TYPES),
  amountMinorUnits: fundTargetAmountSchema,
  accountId: z.uuid({ error: "invalid_account" }).nullable().optional(),
  note: z
    .string()
    .trim()
    .max(120, { error: "note_too_long" })
    .nullable()
    .optional(),
  occurredAt: z
    .string()
    .regex(ISO_DATE_REGEX, { error: "invalid_date" })
    .refine(isValidIsoCalendarDate, { error: "invalid_date" })
    .default(() => getTodayUtcIsoDate()),
});

export type CreateSinkingFundInput = z.infer<typeof createSinkingFundSchema>;
export type UpdateSinkingFundInput = z.infer<typeof updateSinkingFundSchema>;
export type RecordSinkingFundEntryInput = z.infer<
  typeof recordSinkingFundEntrySchema
>;

export type SinkingFundDomainErrorCode =
  | "NOT_FOUND"
  | "ARCHIVED"
  | "CATEGORY_NOT_FOUND"
  | "ACCOUNT_NOT_FOUND"
  | "INVALID_ACCOUNT_TYPE"
  | "CURRENCY_MISMATCH"
  | "INSUFFICIENT_FUND_BALANCE"
  | "INSUFFICIENT_FUNDS"
  | "FUND_HAS_HISTORY"
  | "CONFLICT";

export interface SinkingFundDto {
  id: string;
  name: string;
  currencyCode: CurrencyCode;
  targetAmountMinorUnits: number;
  currentAmountMinorUnits: number;
  remainingAmountMinorUnits: number;
  progressPercent: number;
  clampedProgressPercent: number;
  isOverfunded: boolean;
  overfundedMinorUnits: number;
  targetDate: string | null;
  suggestedMonthlyContributionMinorUnits: number | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  color: AccentColor | null;
  canDelete: boolean;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SinkingFundEntryDto {
  id: string;
  sinkingFundId: string;
  sinkingFundName: string;
  type: SinkingFundEntryType;
  amountMinorUnits: number;
  currencyCode: CurrencyCode;
  accountId: string | null;
  accountName: string | null;
  note: string | null;
  occurredOn: string;
  createdAt: string;
}

export interface SinkingFundLiquidAccountOptionDto {
  id: string;
  name: string;
  type: "cash" | "debit";
  currencyCode: CurrencyCode;
  currentBalanceMinorUnits: number;
}

export interface SinkingFundCategoryOptionDto {
  id: string;
  name: string;
  color: string | null;
}

export interface SinkingFundsOverviewDto {
  funds: SinkingFundDto[];
  recentEntries: SinkingFundEntryDto[];
  liquidAccounts: SinkingFundLiquidAccountOptionDto[];
  categories: SinkingFundCategoryOptionDto[];
  primaryCurrencyCode: CurrencyCode;
  totalSavedMinorUnits: number;
  totalTargetMinorUnits: number;
  overallProgressPercent: number;
  totalSuggestedMonthlyMinorUnits: number;
  activeFundsCount: number;
  archivedFundsCount: number;
}
