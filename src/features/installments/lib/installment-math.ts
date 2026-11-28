interface InstallmentSchedule {
  firstInstallmentMinorUnits: number;
  baseInstallmentMinorUnits: number;
  remainderMinorUnits: number;
}

export interface MonthlyProjectionPointDto {
  monthKey: string;
  year: number;
  month: number;
  amountMinorUnits: number;
  activePlansCount: number;
}

/**
 * Splits a total integer amount across N installments using BigInt arithmetic.
 * Any remainder minor units are absorbed by the first installment so the sum
 * across all installments equals totalAmountMinorUnits exactly.
 */
export function computeInstallmentSchedule(
  totalAmountMinorUnits: number,
  totalInstallments: number,
): InstallmentSchedule {
  if (totalInstallments <= 0 || totalAmountMinorUnits <= 0) {
    return {
      firstInstallmentMinorUnits: 0,
      baseInstallmentMinorUnits: 0,
      remainderMinorUnits: 0,
    };
  }

  const total = BigInt(totalAmountMinorUnits);
  const count = BigInt(totalInstallments);
  const base = total / count;
  const remainder = total % count;
  const first = base + remainder;

  return {
    firstInstallmentMinorUnits: Number(first),
    baseInstallmentMinorUnits: Number(base),
    remainderMinorUnits: Number(remainder),
  };
}

/**
 * Returns the exact minor units for a zero-based installment index.
 */
function getInstallmentAmountForIndex(
  totalAmountMinorUnits: number,
  totalInstallments: number,
  installmentIndex: number,
): number {
  if (installmentIndex < 0 || installmentIndex >= totalInstallments) {
    return 0;
  }

  const schedule = computeInstallmentSchedule(
    totalAmountMinorUnits,
    totalInstallments,
  );
  return installmentIndex === 0
    ? schedule.firstInstallmentMinorUnits
    : schedule.baseInstallmentMinorUnits;
}

/**
 * Computes remaining unpaid minor units using BigInt arithmetic.
 * When paidInstallments === 0, the full totalAmountMinorUnits remains.
 * When paidInstallments >= 1, the first installment (base + remainder) was
 * already covered, leaving base * (totalInstallments - paidInstallments).
 */
export function computeRemainingAmountMinorUnits(
  totalAmountMinorUnits: number,
  totalInstallments: number,
  paidInstallments: number,
): number {
  if (totalAmountMinorUnits <= 0 || totalInstallments <= 0) {
    return 0;
  }
  if (paidInstallments <= 0) {
    return totalAmountMinorUnits;
  }
  if (paidInstallments >= totalInstallments) {
    return 0;
  }

  const total = BigInt(totalAmountMinorUnits);
  const count = BigInt(totalInstallments);
  const paid = BigInt(paidInstallments);
  const base = total / count;

  return Number(base * (count - paid));
}

/**
 * Returns the next due installment amount for an active plan, or 0 if settled.
 */
export function computeCurrentPeriodInstallmentMinorUnits(
  totalAmountMinorUnits: number,
  totalInstallments: number,
  paidInstallments: number,
  status: "active" | "settled" = "active",
): number {
  if (status === "settled" || paidInstallments >= totalInstallments) {
    return 0;
  }

  return getInstallmentAmountForIndex(
    totalAmountMinorUnits,
    totalInstallments,
    Math.max(0, paidInstallments),
  );
}

function formatYearMonthUtc(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function addMonthsToYearMonth(yearMonth: string, offsetMonths: number): string {
  const parts = yearMonth.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const utcDate = new Date(Date.UTC(year, month - 1 + offsetMonths, 1));
  return formatYearMonthUtc(utcDate);
}

/**
 * Returns the estimated payoff month ("YYYY-MM") in UTC based on remaining installments.
 */
export function computeEstimatedPayoffMonth(
  purchaseDate: string,
  totalInstallments: number,
  paidInstallments: number,
  now = new Date(),
  settledAt?: Date | null,
): string {
  const remainingCount = Math.max(0, totalInstallments - paidInstallments);
  if (remainingCount === 0) {
    if (settledAt) {
      return formatYearMonthUtc(settledAt);
    }
    const purchaseYearMonth = purchaseDate.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(purchaseYearMonth)) {
      return addMonthsToYearMonth(
        purchaseYearMonth,
        Math.max(0, totalInstallments - 1),
      );
    }
    return formatYearMonthUtc(now);
  }

  const currentYearMonth = formatYearMonthUtc(now);
  return addMonthsToYearMonth(currentYearMonth, remainingCount - 1);
}

/**
 * Builds a deterministic 12-month projection starting from the current UTC month.
 */
export function buildMonthlyProjection(
  plans: ReadonlyArray<{
    totalAmountMinorUnits: number;
    totalInstallments: number;
    paidInstallments: number;
    status: "active" | "settled";
  }>,
  monthsCount = 12,
  now = new Date(),
): MonthlyProjectionPointDto[] {
  const startYear = now.getUTCFullYear();
  const startMonthIndex = now.getUTCMonth();

  const points: MonthlyProjectionPointDto[] = [];

  for (let offset = 0; offset < monthsCount; offset++) {
    const utcMonthDate = new Date(
      Date.UTC(startYear, startMonthIndex + offset, 1),
    );
    const year = utcMonthDate.getUTCFullYear();
    const month = utcMonthDate.getUTCMonth() + 1;
    const monthKey = formatYearMonthUtc(utcMonthDate);

    let monthSum = BigInt(0);
    let activePlansCount = 0;

    for (const plan of plans) {
      if (plan.status !== "active") {
        continue;
      }
      const targetIndex = plan.paidInstallments + offset;
      if (targetIndex < 0 || targetIndex >= plan.totalInstallments) {
        continue;
      }

      const installmentAmount = getInstallmentAmountForIndex(
        plan.totalAmountMinorUnits,
        plan.totalInstallments,
        targetIndex,
      );
      if (installmentAmount > 0) {
        monthSum += BigInt(installmentAmount);
        activePlansCount += 1;
      }
    }

    points.push({
      monthKey,
      year,
      month,
      amountMinorUnits: Number(monthSum),
      activePlansCount,
    });
  }

  return points;
}
