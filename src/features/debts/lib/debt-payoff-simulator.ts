export type DebtStrategy = "snowball" | "avalanche";

export const DEFAULT_MAX_PAYOFF_MONTHS = 360;
export const APR_MAX_BPS = 100_000;
const ANNUAL_MONTH_DIVISOR_BIGINT = BigInt(120_000);
const ANNUAL_MONTH_HALF_BIGINT = BigInt(60_000);

export interface SimulatableDebt {
  id: string;
  name: string;
  balanceMinorUnits: bigint;
  minimumPaymentMinorUnits: bigint;
  /** Annual interest rate in basis points (`10_000 = 100%`, e.g., `4850 = 48.50%`). */
  interestRateBps: number;
}

export interface DebtPayoffOrderEntry {
  debtId: string;
  name: string;
  rank: number;
  payoffMonth: number;
  interestPaidMinorUnits: bigint;
  totalPaidMinorUnits: bigint;
}

export interface DebtMonthOnePlanEntry {
  debtId: string;
  name: string;
  rank: number;
  isFocusDebt: boolean;
  startingBalanceMinorUnits: bigint;
  accruedInterestMinorUnits: bigint;
  minimumPaymentMinorUnits: bigint;
  extraPaymentMinorUnits: bigint;
  totalPaymentMinorUnits: bigint;
  endingBalanceMinorUnits: bigint;
}

export interface DebtTimelinePoint {
  month: number;
  totalRemainingMinorUnits: bigint;
}

export interface DebtPayoffSimulationResult {
  strategy: DebtStrategy;
  valid: boolean;
  shortfallMinorUnits: bigint;
  totalMinimumsMinorUnits: bigint;
  monthlyBudgetMinorUnits: bigint;
  payoffMonths: number;
  estimatedPayoffDate: string | null;
  totalInterestMinorUnits: bigint;
  totalPaidMinorUnits: bigint;
  capped: boolean;
  payoffOrder: DebtPayoffOrderEntry[];
  monthOnePlan: DebtMonthOnePlanEntry[];
  balanceTimeline: DebtTimelinePoint[];
}

export interface DebtStrategyComparisonResult {
  snowball: DebtPayoffSimulationResult;
  avalanche: DebtPayoffSimulationResult;
  interestSavedMinorUnits: bigint;
  monthsSaved: number;
}

type DebtComparator = (a: SimulatableDebt, b: SimulatableDebt) => number;

const DEBT_STRATEGY_COMPARATORS: Record<DebtStrategy, DebtComparator> = {
  snowball: (a, b) => {
    if (a.balanceMinorUnits < b.balanceMinorUnits) {
      return -1;
    }
    if (a.balanceMinorUnits > b.balanceMinorUnits) {
      return 1;
    }
    if (a.interestRateBps !== b.interestRateBps) {
      return b.interestRateBps - a.interestRateBps;
    }
    return a.id.localeCompare(b.id);
  },
  avalanche: (a, b) => {
    if (a.interestRateBps !== b.interestRateBps) {
      return b.interestRateBps - a.interestRateBps;
    }
    if (a.balanceMinorUnits < b.balanceMinorUnits) {
      return -1;
    }
    if (a.balanceMinorUnits > b.balanceMinorUnits) {
      return 1;
    }
    return a.id.localeCompare(b.id);
  },
};

function computeMonthlyInterestMinorUnits(
  balanceMinorUnits: bigint,
  interestRateBps: number,
): bigint {
  if (balanceMinorUnits <= BigInt(0) || interestRateBps <= 0) {
    return BigInt(0);
  }

  return (
    (balanceMinorUnits * BigInt(interestRateBps) + ANNUAL_MONTH_HALF_BIGINT) /
    ANNUAL_MONTH_DIVISOR_BIGINT
  );
}

function addUtcMonthsIsoDate(startDateUtc: Date, months: number): string {
  const target = new Date(
    Date.UTC(
      startDateUtc.getUTCFullYear(),
      startDateUtc.getUTCMonth() + months,
      1,
    ),
  );
  const year = target.getUTCFullYear();
  const month = String(target.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

/**
 * Runs a deterministic pure `BigInt` debt payoff simulation for a single currency
 * using the requested strategy comparator.
 */
export function simulateDebtPayoff({
  debts,
  monthlyBudgetMinorUnits,
  strategy,
  maxMonths = DEFAULT_MAX_PAYOFF_MONTHS,
  startDateUtc = new Date(),
}: {
  debts: readonly SimulatableDebt[];
  monthlyBudgetMinorUnits: bigint;
  strategy: DebtStrategy;
  maxMonths?: number;
  startDateUtc?: Date;
}): DebtPayoffSimulationResult {
  const activeDebts = debts
    .filter((debt) => debt.balanceMinorUnits > BigInt(0))
    .sort(DEBT_STRATEGY_COMPARATORS[strategy]);

  let totalMinimumsMinorUnits = BigInt(0);
  let initialRemainingMinorUnits = BigInt(0);

  for (const debt of activeDebts) {
    totalMinimumsMinorUnits += debt.minimumPaymentMinorUnits;
    initialRemainingMinorUnits += debt.balanceMinorUnits;
  }

  if (activeDebts.length === 0) {
    return {
      strategy,
      valid: true,
      shortfallMinorUnits: BigInt(0),
      totalMinimumsMinorUnits: BigInt(0),
      monthlyBudgetMinorUnits,
      payoffMonths: 0,
      estimatedPayoffDate: null,
      totalInterestMinorUnits: BigInt(0),
      totalPaidMinorUnits: BigInt(0),
      capped: false,
      payoffOrder: [],
      monthOnePlan: [],
      balanceTimeline: [{ month: 0, totalRemainingMinorUnits: BigInt(0) }],
    };
  }

  if (monthlyBudgetMinorUnits < totalMinimumsMinorUnits) {
    return {
      strategy,
      valid: false,
      shortfallMinorUnits: totalMinimumsMinorUnits - monthlyBudgetMinorUnits,
      totalMinimumsMinorUnits,
      monthlyBudgetMinorUnits,
      payoffMonths: 0,
      estimatedPayoffDate: null,
      totalInterestMinorUnits: BigInt(0),
      totalPaidMinorUnits: BigInt(0),
      capped: false,
      payoffOrder: [],
      monthOnePlan: [],
      balanceTimeline: [
        { month: 0, totalRemainingMinorUnits: initialRemainingMinorUnits },
      ],
    };
  }

  const states = activeDebts.map((debt, index) => ({
    id: debt.id,
    name: debt.name,
    rank: index + 1,
    remainingBalance: debt.balanceMinorUnits,
    minimumPaymentMinorUnits: debt.minimumPaymentMinorUnits,
    interestRateBps: debt.interestRateBps,
    interestPaid: BigInt(0),
    totalPaid: BigInt(0),
    payoffMonth: null as number | null,
  }));

  const payoffOrder: DebtPayoffOrderEntry[] = [];
  const monthOnePlan: DebtMonthOnePlanEntry[] = [];
  const balanceTimeline: DebtTimelinePoint[] = [
    { month: 0, totalRemainingMinorUnits: initialRemainingMinorUnits },
  ];

  let totalInterestMinorUnits = BigInt(0);
  let totalPaidMinorUnits = BigInt(0);
  let payoffMonths = 0;
  let capped = false;

  for (let month = 1; month <= maxMonths; month += 1) {
    const monthStartBalances =
      month === 1 ? states.map((state) => state.remainingBalance) : [];
    const monthAccruedInterest: bigint[] = new Array(states.length).fill(
      BigInt(0),
    );
    const monthMinimumPaid: bigint[] = new Array(states.length).fill(BigInt(0));
    const monthExtraPaid: bigint[] = new Array(states.length).fill(BigInt(0));

    let totalMinimumsPaidThisMonth = BigInt(0);

    // 1. Accrue monthly interest and pay each active debt's scheduled minimum.
    for (let i = 0; i < states.length; i += 1) {
      const state = states[i];
      if (!state || state.remainingBalance <= BigInt(0)) {
        continue;
      }

      const accruedInterest = computeMonthlyInterestMinorUnits(
        state.remainingBalance,
        state.interestRateBps,
      );
      monthAccruedInterest[i] = accruedInterest;
      state.remainingBalance += accruedInterest;
      state.interestPaid += accruedInterest;
      totalInterestMinorUnits += accruedInterest;

      const minimumPayment =
        state.remainingBalance < state.minimumPaymentMinorUnits
          ? state.remainingBalance
          : state.minimumPaymentMinorUnits;

      state.remainingBalance -= minimumPayment;
      state.totalPaid += minimumPayment;
      monthMinimumPaid[i] = minimumPayment;
      totalMinimumsPaidThisMonth += minimumPayment;
      totalPaidMinorUnits += minimumPayment;
    }

    // 2. Cascade remaining extra monthly budget down priority-ordered debts.
    let extraRemaining =
      monthlyBudgetMinorUnits > totalMinimumsPaidThisMonth
        ? monthlyBudgetMinorUnits - totalMinimumsPaidThisMonth
        : BigInt(0);

    for (let i = 0; i < states.length && extraRemaining > BigInt(0); i += 1) {
      const state = states[i];
      if (!state || state.remainingBalance <= BigInt(0)) {
        continue;
      }

      const extraPayment =
        state.remainingBalance < extraRemaining
          ? state.remainingBalance
          : extraRemaining;

      state.remainingBalance -= extraPayment;
      state.totalPaid += extraPayment;
      monthExtraPaid[i] = extraPayment;
      extraRemaining -= extraPayment;
      totalPaidMinorUnits += extraPayment;
    }

    let totalRemainingAfterMonth = BigInt(0);

    for (let i = 0; i < states.length; i += 1) {
      const state = states[i];
      if (!state) {
        continue;
      }

      if (state.remainingBalance === BigInt(0) && state.payoffMonth === null) {
        state.payoffMonth = month;
        payoffOrder.push({
          debtId: state.id,
          name: state.name,
          rank: state.rank,
          payoffMonth: month,
          interestPaidMinorUnits: state.interestPaid,
          totalPaidMinorUnits: state.totalPaid,
        });
      }

      if (month === 1) {
        const minPaid = monthMinimumPaid[i] ?? BigInt(0);
        const extraPaid = monthExtraPaid[i] ?? BigInt(0);
        monthOnePlan.push({
          debtId: state.id,
          name: state.name,
          rank: state.rank,
          isFocusDebt: state.rank === 1,
          startingBalanceMinorUnits: monthStartBalances[i] ?? BigInt(0),
          accruedInterestMinorUnits: monthAccruedInterest[i] ?? BigInt(0),
          minimumPaymentMinorUnits: minPaid,
          extraPaymentMinorUnits: extraPaid,
          totalPaymentMinorUnits: minPaid + extraPaid,
          endingBalanceMinorUnits: state.remainingBalance,
        });
      }

      totalRemainingAfterMonth += state.remainingBalance;
    }

    balanceTimeline.push({
      month,
      totalRemainingMinorUnits: totalRemainingAfterMonth,
    });

    if (totalRemainingAfterMonth === BigInt(0)) {
      payoffMonths = month;
      break;
    }

    if (month === maxMonths) {
      payoffMonths = maxMonths;
      capped = true;
    }
  }

  return {
    strategy,
    valid: true,
    shortfallMinorUnits: BigInt(0),
    totalMinimumsMinorUnits,
    monthlyBudgetMinorUnits,
    payoffMonths,
    estimatedPayoffDate:
      !capped && payoffMonths > 0
        ? addUtcMonthsIsoDate(startDateUtc, payoffMonths)
        : null,
    totalInterestMinorUnits,
    totalPaidMinorUnits,
    capped,
    payoffOrder,
    monthOnePlan,
    balanceTimeline,
  };
}

/**
 * Compares Snowball vs. Avalanche strategies for the exact same debt roster
 * and monthly budget, returning exact BigInt interest savings and months saved.
 */
export function compareDebtStrategies(
  debts: readonly SimulatableDebt[],
  monthlyBudgetMinorUnits: bigint,
  options?: {
    maxMonths?: number;
    startDateUtc?: Date;
  },
): DebtStrategyComparisonResult {
  const snowball = simulateDebtPayoff({
    debts,
    monthlyBudgetMinorUnits,
    strategy: "snowball",
    maxMonths: options?.maxMonths,
    startDateUtc: options?.startDateUtc,
  });

  const avalanche = simulateDebtPayoff({
    debts,
    monthlyBudgetMinorUnits,
    strategy: "avalanche",
    maxMonths: options?.maxMonths,
    startDateUtc: options?.startDateUtc,
  });

  const canCompare = snowball.valid && avalanche.valid;
  const interestSavedMinorUnits = canCompare
    ? snowball.totalInterestMinorUnits - avalanche.totalInterestMinorUnits
    : BigInt(0);
  const monthsSaved = canCompare
    ? snowball.payoffMonths - avalanche.payoffMonths
    : 0;

  return {
    snowball,
    avalanche,
    interestSavedMinorUnits,
    monthsSaved,
  };
}

/**
 * Formats integer APR basis points (`100 = 1%`, `4850 = 48.5%`) cleanly without floats.
 */
export function formatAprBps(bps: number): string {
  const absBps = Math.max(0, Math.trunc(bps));
  const whole = Math.floor(absBps / 100);
  const remainder = absBps % 100;

  if (remainder === 0) {
    return String(whole);
  }

  const trimmedFraction = String(remainder).padStart(2, "0").replace(/0+$/, "");

  return `${whole}.${trimmedFraction}`;
}

const ARABIC_INDIC_DIGIT_OFFSET = 0x0660;
const EXTENDED_ARABIC_INDIC_DIGIT_OFFSET = 0x06f0;

/**
 * Pure string parser converting a user-entered APR percentage (`0`..`1000`, up to 2 decimals)
 * into integer basis points (`0..100_000`) without floating-point arithmetic.
 */
export function parseAprInputToBps(raw: string): number | null {
  let normalized = "";
  for (const char of raw) {
    const codePoint = char.codePointAt(0);
    if (codePoint === undefined) {
      continue;
    }
    if (
      codePoint >= ARABIC_INDIC_DIGIT_OFFSET &&
      codePoint <= ARABIC_INDIC_DIGIT_OFFSET + 9
    ) {
      normalized += String(codePoint - ARABIC_INDIC_DIGIT_OFFSET);
    } else if (
      codePoint >= EXTENDED_ARABIC_INDIC_DIGIT_OFFSET &&
      codePoint <= EXTENDED_ARABIC_INDIC_DIGIT_OFFSET + 9
    ) {
      normalized += String(codePoint - EXTENDED_ARABIC_INDIC_DIGIT_OFFSET);
    } else if (char === "٫" || char === ",") {
      normalized += ".";
    } else {
      normalized += char;
    }
  }

  const cleaned = normalized
    .replace(/[\u200E\u200F\u202A-\u202E\s%٪]/g, "")
    .trim();

  if (cleaned.length === 0) {
    return null;
  }

  const match = /^(\d{0,4})(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) {
    return null;
  }

  const wholePart = match[1] ?? "";
  const fracPart = match[2] ?? "";
  if (wholePart.length === 0 && fracPart.length === 0) {
    return null;
  }

  const whole = wholePart.length > 0 ? Number.parseInt(wholePart, 10) : 0;
  const frac = Number.parseInt(fracPart.padEnd(2, "0"), 10);
  const bps = whole * 100 + frac;

  if (bps < 0 || bps > APR_MAX_BPS) {
    return null;
  }

  return bps;
}
