import { z } from "zod";
import type { AccountType } from "@/features/accounts/schemas/account-schema";
import {
  getTodayUtcIsoDate,
  ISO_DATE_REGEX,
  isValidIsoCalendarDate,
} from "@/features/transactions/schemas/expense-schema";
import {
  type CurrencyCode,
  MAX_MONEY_MINOR_UNITS,
} from "@/shared/i18n/currencies";

export const createTransferSchema = z
  .object({
    fromAccountId: z.uuid({ error: "invalid_source_account" }),
    toAccountId: z.uuid({ error: "invalid_destination_account" }),
    amountMinorUnits: z
      .number()
      .int({ error: "invalid_amount" })
      .min(1, { error: "amount_positive" })
      .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" }),
    destinationAmountMinorUnits: z
      .number()
      .int({ error: "invalid_amount" })
      .min(1, { error: "amount_positive" })
      .max(MAX_MONEY_MINOR_UNITS, { error: "amount_too_large" })
      .nullable()
      .optional(),
    description: z
      .string()
      .trim()
      .max(120, { error: "description_too_long" })
      .optional(),
    occurredAt: z
      .string()
      .regex(ISO_DATE_REGEX, { error: "invalid_date" })
      .refine(isValidIsoCalendarDate, { error: "invalid_date" })
      .default(() => getTodayUtcIsoDate()),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: "same_account",
    path: ["toAccountId"],
  });

export const deleteTransferSchema = z.object({
  transactionId: z.uuid({ error: "invalid_transaction" }),
});

export type CreateTransferInput = z.infer<typeof createTransferSchema>;

export type TransferDomainErrorCode =
  | "ACCOUNT_NOT_FOUND"
  | "SAME_ACCOUNT"
  | "INVALID_SOURCE_ACCOUNT"
  | "DESTINATION_AMOUNT_REQUIRED"
  | "INSUFFICIENT_FUNDS"
  | "EXCEEDS_CREDIT_DEBT"
  | "REVERSAL_INSUFFICIENT_FUNDS"
  | "REVERSAL_CREDIT_LIMIT_EXCEEDED"
  | "NOT_FOUND"
  | "CONFLICT";

export interface CreatedTransferDto {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amountMinorUnits: number;
  currencyCode: CurrencyCode;
  destinationAmountMinorUnits: number | null;
  destinationCurrencyCode: CurrencyCode;
  occurredOn: string;
  description: string | null;
}

export interface RecentTransferDto {
  id: string;
  fromAccountId: string;
  fromAccountName: string;
  fromAccountType: AccountType;
  toAccountId: string;
  toAccountName: string;
  toAccountType: AccountType;
  amountMinorUnits: number;
  currencyCode: CurrencyCode;
  destinationAmountMinorUnits: number | null;
  destinationCurrencyCode: CurrencyCode;
  occurredOn: string;
  description: string | null;
  createdAt: string;
}
