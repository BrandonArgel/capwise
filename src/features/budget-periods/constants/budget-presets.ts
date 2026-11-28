import type { AccentColor } from "@/shared/config/colors";

export type BudgetCategoryRole =
  | "fixed_costs"
  | "savings"
  | "investments"
  | "guilt_free"
  | "custom";

interface BudgetPresetItem {
  readonly id: string;
  readonly role: BudgetCategoryRole;
  readonly percentageBps: number;
  readonly colorClass: string;
  readonly colorKey: AccentColor;
  readonly defaultName: string;
}

export interface BudgetPreset {
  readonly id: BudgetPresetId;
  readonly ratio: string;
  readonly featuredInOnboarding: boolean;
  readonly items: readonly BudgetPresetItem[];
}

export const BUDGET_PRESETS = [
  {
    id: "50_30_20",
    ratio: "50 / 30 / 20",
    featuredInOnboarding: true,
    items: [
      {
        id: "needs",
        role: "fixed_costs",
        percentageBps: 5000,
        colorClass: "bg-sky-500 dark:bg-sky-400",
        colorKey: "cyan",
        defaultName: "Needs",
      },
      {
        id: "wants",
        role: "guilt_free",
        percentageBps: 3000,
        colorClass: "bg-violet-500 dark:bg-violet-400",
        colorKey: "purple",
        defaultName: "Wants",
      },
      {
        id: "savings_debt",
        role: "savings",
        percentageBps: 2000,
        colorClass: "bg-emerald-500 dark:bg-emerald-400",
        colorKey: "green",
        defaultName: "Savings & Debt",
      },
    ],
  },
  {
    id: "70_20_10",
    ratio: "70 / 20 / 10",
    featuredInOnboarding: true,
    items: [
      {
        id: "living",
        role: "fixed_costs",
        percentageBps: 7000,
        colorClass: "bg-sky-500 dark:bg-sky-400",
        colorKey: "cyan",
        defaultName: "Living Expenses",
      },
      {
        id: "savings_investments",
        role: "investments",
        percentageBps: 2000,
        colorClass: "bg-emerald-500 dark:bg-emerald-400",
        colorKey: "green",
        defaultName: "Savings & Investments",
      },
      {
        id: "debt_giving",
        role: "savings",
        percentageBps: 1000,
        colorClass: "bg-amber-500 dark:bg-amber-400",
        colorKey: "yellow",
        defaultName: "Debt & Giving",
      },
    ],
  },
  {
    id: "60_20_20",
    ratio: "60 / 20 / 20",
    featuredInOnboarding: true,
    items: [
      {
        id: "essentials",
        role: "fixed_costs",
        percentageBps: 6000,
        colorClass: "bg-sky-500 dark:bg-sky-400",
        colorKey: "cyan",
        defaultName: "Essentials",
      },
      {
        id: "lifestyle",
        role: "guilt_free",
        percentageBps: 2000,
        colorClass: "bg-violet-500 dark:bg-violet-400",
        colorKey: "purple",
        defaultName: "Lifestyle",
      },
      {
        id: "savings",
        role: "savings",
        percentageBps: 2000,
        colorClass: "bg-emerald-500 dark:bg-emerald-400",
        colorKey: "green",
        defaultName: "Savings",
      },
    ],
  },
  {
    id: "80_20",
    ratio: "80 / 20",
    featuredInOnboarding: true,
    items: [
      {
        id: "spending",
        role: "guilt_free",
        percentageBps: 8000,
        colorClass: "bg-sky-500 dark:bg-sky-400",
        colorKey: "cyan",
        defaultName: "Spending",
      },
      {
        id: "pay_yourself_first",
        role: "savings",
        percentageBps: 2000,
        colorClass: "bg-emerald-500 dark:bg-emerald-400",
        colorKey: "green",
        defaultName: "Pay Yourself First",
      },
    ],
  },
  {
    id: "60_20_10_10",
    ratio: "60 / 20 / 10 / 10",
    featuredInOnboarding: false,
    items: [
      {
        id: "essentials",
        role: "fixed_costs",
        percentageBps: 6000,
        colorClass: "bg-sky-500 dark:bg-sky-400",
        colorKey: "cyan",
        defaultName: "Essentials",
      },
      {
        id: "savings_investments",
        role: "investments",
        percentageBps: 2000,
        colorClass: "bg-emerald-500 dark:bg-emerald-400",
        colorKey: "green",
        defaultName: "Savings & Investments",
      },
      {
        id: "lifestyle",
        role: "guilt_free",
        percentageBps: 1000,
        colorClass: "bg-violet-500 dark:bg-violet-400",
        colorKey: "purple",
        defaultName: "Lifestyle",
      },
      {
        id: "debt_goals",
        role: "savings",
        percentageBps: 1000,
        colorClass: "bg-amber-500 dark:bg-amber-400",
        colorKey: "yellow",
        defaultName: "Debt & Goals",
      },
    ],
  },
  {
    id: "50_25_15_10",
    ratio: "50 / 25 / 15 / 10",
    featuredInOnboarding: false,
    items: [
      {
        id: "essentials",
        role: "fixed_costs",
        percentageBps: 5000,
        colorClass: "bg-sky-500 dark:bg-sky-400",
        colorKey: "cyan",
        defaultName: "Essentials",
      },
      {
        id: "wants",
        role: "guilt_free",
        percentageBps: 2500,
        colorClass: "bg-violet-500 dark:bg-violet-400",
        colorKey: "purple",
        defaultName: "Wants",
      },
      {
        id: "savings_investments",
        role: "investments",
        percentageBps: 1500,
        colorClass: "bg-emerald-500 dark:bg-emerald-400",
        colorKey: "green",
        defaultName: "Savings & Investments",
      },
      {
        id: "emergency_debt",
        role: "savings",
        percentageBps: 1000,
        colorClass: "bg-amber-500 dark:bg-amber-400",
        colorKey: "orange",
        defaultName: "Emergency & Debt",
      },
    ],
  },
] as const;

export const ONBOARDING_BUDGET_PRESETS = BUDGET_PRESETS.filter(
  (preset) => preset.featuredInOnboarding,
);

export type BudgetPresetId = (typeof BUDGET_PRESETS)[number]["id"];

export const DEFAULT_BUDGET_PRESET_ID: BudgetPresetId = "50_30_20";

const PRESET_BY_ID = new Map<BudgetPresetId, (typeof BUDGET_PRESETS)[number]>(
  BUDGET_PRESETS.map((preset) => [preset.id, preset]),
);

const PRESET_ID_SET = new Set<string>(
  BUDGET_PRESETS.map((preset) => preset.id),
);

export function isBudgetPresetId(
  value: string | null | undefined,
): value is BudgetPresetId {
  return typeof value === "string" && PRESET_ID_SET.has(value);
}

export function getBudgetPresetById(id: BudgetPresetId) {
  return PRESET_BY_ID.get(id) ?? BUDGET_PRESETS[0];
}

interface PresetAllocationResult {
  id: string;
  percentageBps: number;
  allocatedMinorUnits: number;
}

const TOTAL_BASIS_POINTS = BigInt(10_000);

/**
 * Splits `incomeMinorUnits` across preset buckets using pure BigInt arithmetic.
 * Any integer remainder is assigned to the last bucket so the sum of all
 * allocations always equals `incomeMinorUnits` exactly.
 */
export function calculatePresetAllocations(
  incomeMinorUnits: number,
  items: readonly { id: string; percentageBps: number }[],
): PresetAllocationResult[] {
  if (items.length === 0) {
    return [];
  }

  const totalIncome = BigInt(Math.max(0, Math.trunc(incomeMinorUnits)));
  let allocatedSum = BigInt(0);

  const allocations = items.map((item, index) => {
    const isLast = index === items.length - 1;
    const amount = isLast
      ? totalIncome - allocatedSum
      : (totalIncome * BigInt(item.percentageBps)) / TOTAL_BASIS_POINTS;
    allocatedSum += amount;

    return {
      id: item.id,
      percentageBps: item.percentageBps,
      allocatedMinorUnits: Number(amount),
    };
  });

  return allocations;
}
