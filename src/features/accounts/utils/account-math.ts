import {
  type AccountDto,
  type CurrencyAccountSummary,
  isSupportedAccountCurrencyCode,
} from "@/features/accounts/schemas/account-schema";
import { isAccentColor } from "@/shared/config/colors";
import type { accounts } from "@/shared/db/schema/accounts";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import type { CurrencyCode } from "@/shared/i18n/currencies";

type AccountRow = typeof accounts.$inferSelect;

/**
 * Computes a positive day-offset between statement closing day and payment due day
 * (always 1..31) to preserve the existing DB `payment_due_offset_days > 0` check.
 */
export function computePaymentDueOffsetDays(
  closingDay: number,
  dueDay: number,
): number {
  if (dueDay > closingDay) {
    return dueDay - closingDay;
  }
  return 31 - closingDay + dueDay;
}

/**
 * Computes available credit as `BigInt(creditLimit) + BigInt(currentBalance)`,
 * where credit card debt is stored as `currentBalance <= 0`.
 */
function computeAvailableCreditMinorUnits(
  creditLimit: number,
  currentBalance: number,
): number {
  return Number(BigInt(creditLimit) + BigInt(currentBalance));
}

/**
 * Converts a negative credit card balance into a non-negative debt figure for display.
 */
function computeCreditDebtMinorUnits(currentBalance: number): number {
  const balance = BigInt(currentBalance);
  return balance < BigInt(0) ? Number(-balance) : 0;
}

/**
 * Computes credit utilization percentage using pure BigInt rounded integer division.
 */
function computeCreditUtilizationPercent(
  creditLimit: number,
  currentBalance: number,
): { rawPercent: number; clampedPercent: number } {
  const limit = BigInt(creditLimit);
  if (limit <= BigInt(0)) {
    return { rawPercent: 0, clampedPercent: 0 };
  }

  const used = BigInt(computeCreditDebtMinorUnits(currentBalance));
  if (used <= BigInt(0)) {
    return { rawPercent: 0, clampedPercent: 0 };
  }

  const roundedPercent = Number(
    (used * BigInt(100) + limit / BigInt(2)) / limit,
  );
  return {
    rawPercent: roundedPercent,
    clampedPercent: Math.min(100, Math.max(0, roundedPercent)),
  };
}

/**
 * Maps a Drizzle `accounts` row into a serialized client-safe DTO using BigInt math.
 */
export function mapAccountRowToDto(
  row: AccountRow,
  options?: { canDelete?: boolean },
): AccountDto {
  const currencyCode: CurrencyCode = isSupportedAccountCurrencyCode(
    row.currencyCode,
  )
    ? row.currencyCode
    : DEFAULT_CURRENCY_CODE;

  const isCreditCard = row.type === "credit_card";
  const creditLimitMinorUnits = isCreditCard ? (row.creditLimit ?? 0) : null;
  const debtMinorUnits = isCreditCard
    ? computeCreditDebtMinorUnits(row.currentBalance)
    : 0;

  const availableCreditMinorUnits =
    isCreditCard && creditLimitMinorUnits !== null
      ? computeAvailableCreditMinorUnits(
          creditLimitMinorUnits,
          row.currentBalance,
        )
      : null;

  const utilization =
    isCreditCard && creditLimitMinorUnits !== null
      ? computeCreditUtilizationPercent(
          creditLimitMinorUnits,
          row.currentBalance,
        )
      : null;

  return {
    id: row.id,
    name: row.name,
    type: row.type,
    currencyCode,
    currentBalanceMinorUnits: row.currentBalance,
    debtMinorUnits,
    creditLimitMinorUnits,
    availableCreditMinorUnits,
    utilizationPercent: utilization?.rawPercent ?? null,
    clampedUtilizationPercent: utilization?.clampedPercent ?? null,
    closingDay: isCreditCard ? row.statementClosingDay : null,
    dueDay: isCreditCard ? row.paymentDueDay : null,
    color: isAccentColor(row.color) ? row.color : null,
    canDelete: options?.canDelete ?? false,
    isArchived: row.archivedAt !== null,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Accumulates liquid (`cash` + `debit`) balances and `credit_card` debt per currency
 * using pure `BigInt` addition over active (non-archived) accounts.
 */
export function summarizeAccountsByCurrency(
  accountDtos: AccountDto[],
  baseCurrency?: CurrencyCode,
): CurrencyAccountSummary[] {
  const buckets = new Map<
    CurrencyCode,
    {
      liquidBalance: bigint;
      creditDebt: bigint;
      creditLimit: bigint;
      availableCredit: bigint;
      activeAccountCount: number;
    }
  >();

  for (const account of accountDtos) {
    if (account.isArchived) {
      continue;
    }

    let bucket = buckets.get(account.currencyCode);
    if (!bucket) {
      bucket = {
        liquidBalance: BigInt(0),
        creditDebt: BigInt(0),
        creditLimit: BigInt(0),
        availableCredit: BigInt(0),
        activeAccountCount: 0,
      };
      buckets.set(account.currencyCode, bucket);
    }

    bucket.activeAccountCount += 1;

    if (account.type === "credit_card") {
      bucket.creditDebt += BigInt(account.debtMinorUnits);
      bucket.creditLimit += BigInt(account.creditLimitMinorUnits ?? 0);
      bucket.availableCredit += BigInt(account.availableCreditMinorUnits ?? 0);
    } else {
      bucket.liquidBalance += BigInt(account.currentBalanceMinorUnits);
    }
  }

  const summaries: CurrencyAccountSummary[] = Array.from(buckets.entries()).map(
    ([currencyCode, bucket]) => ({
      currencyCode,
      liquidBalanceMinorUnits: Number(bucket.liquidBalance),
      creditDebtMinorUnits: Number(bucket.creditDebt),
      totalCreditLimitMinorUnits: Number(bucket.creditLimit),
      availableCreditMinorUnits: Number(bucket.availableCredit),
      activeAccountCount: bucket.activeAccountCount,
    }),
  );

  return summaries.toSorted((a, b) => {
    if (baseCurrency) {
      if (a.currencyCode === baseCurrency && b.currencyCode !== baseCurrency) {
        return -1;
      }
      if (b.currencyCode === baseCurrency && a.currencyCode !== baseCurrency) {
        return 1;
      }
    }
    return a.currencyCode.localeCompare(b.currencyCode);
  });
}
