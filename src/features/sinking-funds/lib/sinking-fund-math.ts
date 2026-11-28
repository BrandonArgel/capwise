interface FundProgressMetrics {
  rawPercent: number;
  clampedPercent: number;
  isOverfunded: boolean;
  overfundedMinorUnits: number;
}

/**
 * Computes integer progress percentage (`(current * 100) / target`) using pure BigInt
 * arithmetic, clamping bar percentage to `0..100` while retaining exact overfunded figures.
 */
export function computeFundProgressPercent(
  currentMinorUnits: number,
  targetMinorUnits: number,
): FundProgressMetrics {
  const current = BigInt(currentMinorUnits);
  const target = BigInt(targetMinorUnits);

  if (target <= BigInt(0)) {
    return {
      rawPercent: 0,
      clampedPercent: 0,
      isOverfunded: false,
      overfundedMinorUnits: 0,
    };
  }

  const rawPercent = Number((current * BigInt(100)) / target);
  const clampedPercent = Math.min(100, Math.max(0, rawPercent));
  const isOverfunded = current > target;
  const overfundedMinorUnits = isOverfunded ? Number(current - target) : 0;

  return {
    rawPercent,
    clampedPercent,
    isOverfunded,
    overfundedMinorUnits,
  };
}

/**
 * Computes remaining minor units needed to reach target (`0` once reached or exceeded).
 */
export function computeRemainingMinorUnits(
  currentMinorUnits: number,
  targetMinorUnits: number,
): number {
  const current = BigInt(currentMinorUnits);
  const target = BigInt(targetMinorUnits);
  return target > current ? Number(target - current) : 0;
}

/**
 * Computes remaining calendar months (>= 1) from `nowUtc` to `targetDate` ("YYYY-MM-DD").
 */
function computeRemainingMonthsUtc(
  targetDate: string,
  nowUtc = new Date(),
): number {
  const parts = targetDate.split("-");
  const targetYear = Number(parts[0]);
  const targetMonth = Number(parts[1]);
  if (!targetYear || !targetMonth) {
    return 1;
  }

  const nowYear = nowUtc.getUTCFullYear();
  const nowMonth = nowUtc.getUTCMonth() + 1;
  const diffMonths = (targetYear - nowYear) * 12 + (targetMonth - nowMonth);

  return Math.max(1, diffMonths);
}

/**
 * Computes exact integer ceiling monthly contribution:
 * `(remaining + monthsLeft - 1) / monthsLeft` using pure BigInt division.
 * Returns `null` when `targetDate` is unset or `remaining <= 0`.
 */
export function computeSuggestedMonthlyContribution(
  remainingMinorUnits: number,
  targetDate: string | null | undefined,
  nowUtc = new Date(),
): number | null {
  if (!targetDate) {
    return null;
  }

  const remaining = BigInt(remainingMinorUnits);
  if (remaining <= BigInt(0)) {
    return null;
  }

  const monthsLeft = BigInt(computeRemainingMonthsUtc(targetDate, nowUtc));
  return Number((remaining + monthsLeft - BigInt(1)) / monthsLeft);
}
