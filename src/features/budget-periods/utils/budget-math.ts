import {
  PERCENTAGE_TOTAL_UNITS,
  PERCENTAGE_TOTAL_UNITS_BIGINT,
} from "@/features/budget-periods/lib/budget-percentage-math";
import type {
  BudgetCategoryOverviewDto,
  DashboardKpisDto,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import type { BudgetCategoryRole } from "@/features/onboarding/constants/budget-presets";

const CATEGORY_ROLE_COLORS: Record<BudgetCategoryRole, string> = {
  fixed_costs: "oklch(0.62 0.17 235)",
  guilt_free: "oklch(0.60 0.21 290)",
  savings: "oklch(0.62 0.17 155)",
  investments: "oklch(0.66 0.15 180)",
  custom: "oklch(0.72 0.16 75)",
};

const FALLBACK_PALETTE = [
  "oklch(0.62 0.17 235)",
  "oklch(0.60 0.21 290)",
  "oklch(0.62 0.17 155)",
  "oklch(0.72 0.16 75)",
  "oklch(0.64 0.19 20)",
] as const;

export function getCategoryColor(
  role: BudgetCategoryRole,
  index: number,
  usedColors?: Set<string>,
): string {
  const preferred = CATEGORY_ROLE_COLORS[role];
  if (!usedColors || !usedColors.has(preferred)) {
    usedColors?.add(preferred);
    return preferred;
  }

  for (const candidate of FALLBACK_PALETTE) {
    if (!usedColors.has(candidate)) {
      usedColors.add(candidate);
      return candidate;
    }
  }

  return FALLBACK_PALETTE[index % FALLBACK_PALETTE.length] ?? preferred;
}

interface CategoryBudgetMetrics {
  committedMinorUnits: number;
  availableMinorUnits: number;
  utilizationPercent: number;
  progressRatioBps: number;
}

/**
 * Computes per-category budget totals and ratios strictly using BigInt arithmetic.
 */
export function computeCategoryBudgetMetrics({
  allocatedMinorUnits,
  spentMinorUnits,
  pendingFixedMinorUnits,
  activeInstallmentsMinorUnits = 0,
}: {
  allocatedMinorUnits: number;
  spentMinorUnits: number;
  pendingFixedMinorUnits: number;
  activeInstallmentsMinorUnits?: number;
}): CategoryBudgetMetrics {
  const allocated = BigInt(allocatedMinorUnits);
  const spent = BigInt(spentMinorUnits);
  const pendingFixed = BigInt(pendingFixedMinorUnits);
  const activeInstallments = BigInt(activeInstallmentsMinorUnits);

  const committed = spent + pendingFixed + activeInstallments;
  const available = allocated - committed;

  if (allocated <= BigInt(0)) {
    return {
      committedMinorUnits: Number(committed),
      availableMinorUnits: Number(available),
      utilizationPercent: committed > BigInt(0) ? 100 : 0,
      progressRatioBps: committed > BigInt(0) ? PERCENTAGE_TOTAL_UNITS : 0,
    };
  }

  const utilizationPercent = Number(
    (committed * BigInt(100) + allocated / BigInt(2)) / allocated,
  );

  const rawRatioBps =
    (committed * PERCENTAGE_TOTAL_UNITS_BIGINT + allocated / BigInt(2)) /
    allocated;
  const clampedRatioBps =
    rawRatioBps > PERCENTAGE_TOTAL_UNITS_BIGINT
      ? PERCENTAGE_TOTAL_UNITS_BIGINT
      : rawRatioBps < BigInt(0)
        ? BigInt(0)
        : rawRatioBps;

  return {
    committedMinorUnits: Number(committed),
    availableMinorUnits: Number(available),
    utilizationPercent,
    progressRatioBps: Number(clampedRatioBps),
  };
}

/**
 * Aggregates period-level KPIs strictly using BigInt addition/subtraction.
 */
export function computeDashboardKpis(
  incomeMinorUnits: number,
  categories: Pick<
    BudgetCategoryOverviewDto,
    | "allocatedMinorUnits"
    | "spentMinorUnits"
    | "pendingFixedMinorUnits"
    | "activeInstallmentsMinorUnits"
  >[],
  totalSpentAllMinorUnits?: number,
  totalActiveInstallmentsAllMinorUnits?: number,
): DashboardKpisDto {
  let totalAllocated = BigInt(0);
  let totalCategorySpent = BigInt(0);
  let totalPendingFixed = BigInt(0);
  let totalCategoryInstallments = BigInt(0);

  for (const category of categories) {
    totalAllocated += BigInt(category.allocatedMinorUnits);
    totalCategorySpent += BigInt(category.spentMinorUnits);
    totalPendingFixed += BigInt(category.pendingFixedMinorUnits);
    totalCategoryInstallments += BigInt(category.activeInstallmentsMinorUnits);
  }

  const totalSpent =
    totalSpentAllMinorUnits !== undefined
      ? BigInt(totalSpentAllMinorUnits)
      : totalCategorySpent;
  const totalActiveInstallments =
    totalActiveInstallmentsAllMinorUnits !== undefined
      ? BigInt(totalActiveInstallmentsAllMinorUnits)
      : totalCategoryInstallments;
  const totalCommitted =
    totalSpent + totalPendingFixed + totalActiveInstallments;
  const income = BigInt(incomeMinorUnits);
  const totalAvailable = income - totalCommitted;

  return {
    incomeMinorUnits: Number(income),
    totalAllocatedMinorUnits: Number(totalAllocated),
    totalSpentMinorUnits: Number(totalSpent),
    totalPendingFixedMinorUnits: Number(totalPendingFixed),
    totalActiveInstallmentsMinorUnits: Number(totalActiveInstallments),
    totalCommittedMinorUnits: Number(totalCommitted),
    totalAvailableMinorUnits: Number(totalAvailable),
  };
}

/**
 * Formats a `YYYY-MM-DD` accounting DATE column with `timeZone: "UTC"`
 * to guarantee zero client/server timezone drift.
 */
export function formatAccountingDate(isoDate: string, locale: string): string {
  const parts = isoDate.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) {
    return isoDate;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

/**
 * Formats an accounting DATE range (`startDate` - `endDate`) using `timeZone: "UTC"`.
 */
export function formatAccountingDateRange(
  startDate: string,
  endDate: string,
  locale: string,
): string {
  const startFormatted = formatAccountingDate(startDate, locale);
  const endFormatted = formatAccountingDate(endDate, locale);
  return `${startFormatted} – ${endFormatted}`;
}
