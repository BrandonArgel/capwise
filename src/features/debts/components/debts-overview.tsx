"use client";

import {
  CalendarIcon,
  CreditCardIcon,
  InfoIcon,
  LandmarkIcon,
  PencilIcon,
  PlusIcon,
  ReceiptIcon,
  SparklesIcon,
  Trash2Icon,
  TrendingDownIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CreditCardDebtTermsDialog } from "@/features/debts/components/credit-card-debt-terms-dialog";
import { DebtFormDialog } from "@/features/debts/components/debt-form-dialog";
import { DebtPayoffChart } from "@/features/debts/components/debt-payoff-chart";
import { LogDebtPaymentDialog } from "@/features/debts/components/log-debt-payment-dialog";
import {
  compareDebtStrategies,
  type DebtStrategy,
  formatAprBps,
  type SimulatableDebt,
} from "@/features/debts/lib/debt-payoff-simulator";
import type {
  CreditCardDebtDto,
  DebtsOverviewDto,
  StandaloneDebtDto,
} from "@/features/debts/schemas/debt-schema";
import { deleteDebtAction } from "@/features/debts/server/actions";
import {
  type CurrencyCode,
  formatMinorUnitsAsCurrency,
  formatMinorUnitsForInput,
  getCurrencyMinorUnits,
  getCurrencySymbol,
  parseMoneyInputToMinorUnits,
} from "@/shared/i18n/currencies";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/empty";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { InputGroup, TextField, TextInput } from "@/shared/ui/text-field";

interface DebtsOverviewProps {
  locale: Locale;
  overview: DebtsOverviewDto;
}

type UnifiedDebtItem =
  | {
      simId: string;
      dto: StandaloneDebtDto;
    }
  | {
      simId: string;
      dto: CreditCardDebtDto;
    };

function toSimId(item: StandaloneDebtDto | CreditCardDebtDto): string {
  return `${item.kind}:${item.id}`;
}

function formatUtcPayoffDate(isoDate: string, locale: Locale): string {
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
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

export function DebtsOverview({ locale, overview }: DebtsOverviewProps) {
  const t = useTranslations("features.debts");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const availableCurrencies: CurrencyCode[] =
    overview.currencies.length > 0
      ? overview.currencies
      : [overview.baseCurrency];

  const [selectedCurrencyState, setSelectedCurrencyState] =
    useState<CurrencyCode>(availableCurrencies[0] ?? overview.baseCurrency);
  const activeCurrency = availableCurrencies.includes(selectedCurrencyState)
    ? selectedCurrencyState
    : (availableCurrencies[0] ?? overview.baseCurrency);

  const [strategy, setStrategy] = useState<DebtStrategy>("avalanche");

  const [budgetMinorByCurrency, setBudgetMinorByCurrency] = useState<
    Partial<Record<CurrencyCode, number>>
  >(() => overview.suggestedBudgetByCurrency);
  const [budgetDraftByCurrency, setBudgetDraftByCurrency] = useState<
    Partial<Record<CurrencyCode, string>>
  >({});

  const [isDebtFormOpen, setIsDebtFormOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<StandaloneDebtDto | null>(
    null,
  );
  const [editingCardTerms, setEditingCardTerms] =
    useState<CreditCardDebtDto | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<{
    debt: StandaloneDebtDto;
    recommendedMinorUnits: number | null;
  } | null>(null);
  const [deletingDebt, setDeletingDebt] = useState<StandaloneDebtDto | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const currencyMinorUnits = getCurrencyMinorUnits(activeCurrency);
  const currencySymbol = getCurrencySymbol(activeCurrency, locale);

  const activeStandaloneInCurrency = useMemo(
    () =>
      overview.standaloneDebts.filter(
        (debt) =>
          debt.currencyCode === activeCurrency && debt.balanceMinorUnits > 0,
      ),
    [overview.standaloneDebts, activeCurrency],
  );

  const paidOffStandaloneInCurrency = useMemo(
    () =>
      overview.standaloneDebts.filter(
        (debt) =>
          debt.currencyCode === activeCurrency && debt.balanceMinorUnits <= 0,
      ),
    [overview.standaloneDebts, activeCurrency],
  );

  const cardsInCurrency = useMemo(
    () =>
      overview.creditCardDebts.filter(
        (card) =>
          card.currencyCode === activeCurrency && card.balanceMinorUnits > 0,
      ),
    [overview.creditCardDebts, activeCurrency],
  );

  const unifiedActiveItems = useMemo<UnifiedDebtItem[]>(() => {
    const items: UnifiedDebtItem[] = [];
    for (const card of cardsInCurrency) {
      items.push({ simId: toSimId(card), dto: card });
    }
    for (const loan of activeStandaloneInCurrency) {
      items.push({ simId: toSimId(loan), dto: loan });
    }
    return items;
  }, [cardsInCurrency, activeStandaloneInCurrency]);

  const itemBySimId = useMemo(
    () => new Map(unifiedActiveItems.map((entry) => [entry.simId, entry.dto])),
    [unifiedActiveItems],
  );

  const totalDebtMinorUnits = useMemo(() => {
    let sum = BigInt(0);
    for (const entry of unifiedActiveItems) {
      sum += BigInt(entry.dto.balanceMinorUnits);
    }
    return Number(sum);
  }, [unifiedActiveItems]);

  const totalMinimumsMinorUnits = useMemo(() => {
    let sum = BigInt(0);
    for (const entry of unifiedActiveItems) {
      sum += BigInt(entry.dto.minimumPaymentMinorUnits);
    }
    return Number(sum);
  }, [unifiedActiveItems]);

  const hasAnyUnconfiguredCardMin = useMemo(
    () => cardsInCurrency.some((card) => !card.hasConfiguredMinimumPayment),
    [cardsInCurrency],
  );

  const hasAnyZeroAprDebt = useMemo(
    () => unifiedActiveItems.some((entry) => entry.dto.interestRateBps === 0),
    [unifiedActiveItems],
  );

  const defaultBudgetForCurrency = Math.max(
    totalMinimumsMinorUnits,
    overview.suggestedBudgetByCurrency[activeCurrency] ??
      totalMinimumsMinorUnits,
  );
  const currentMonthlyBudgetMinor =
    budgetMinorByCurrency[activeCurrency] ?? defaultBudgetForCurrency;

  const budgetInputValue =
    budgetDraftByCurrency[activeCurrency] ??
    formatMinorUnitsForInput(
      currentMonthlyBudgetMinor,
      currencyMinorUnits,
      locale,
    );

  const simulatableDebts = useMemo<SimulatableDebt[]>(
    () =>
      unifiedActiveItems.map((entry) => ({
        id: entry.simId,
        name: entry.dto.name,
        balanceMinorUnits: BigInt(entry.dto.balanceMinorUnits),
        minimumPaymentMinorUnits: BigInt(entry.dto.minimumPaymentMinorUnits),
        interestRateBps: entry.dto.interestRateBps,
      })),
    [unifiedActiveItems],
  );

  const comparison = useMemo(
    () =>
      compareDebtStrategies(
        simulatableDebts,
        BigInt(currentMonthlyBudgetMinor),
      ),
    [simulatableDebts, currentMonthlyBudgetMinor],
  );

  const activeSimulation =
    strategy === "snowball" ? comparison.snowball : comparison.avalanche;

  const extraBudgetMinorUnits =
    currentMonthlyBudgetMinor > totalMinimumsMinorUnits
      ? Number(
          BigInt(currentMonthlyBudgetMinor) - BigInt(totalMinimumsMinorUnits),
        )
      : 0;

  const payoffMonthBySimId = useMemo(
    () =>
      new Map(
        activeSimulation.payoffOrder.map((entry) => [
          entry.debtId,
          entry.payoffMonth,
        ]),
      ),
    [activeSimulation.payoffOrder],
  );

  const actionPlanRows = useMemo(() => {
    if (activeSimulation.valid && activeSimulation.monthOnePlan.length > 0) {
      return activeSimulation.monthOnePlan;
    }

    const sorted = [...unifiedActiveItems].sort((a, b) => {
      if (strategy === "snowball") {
        if (a.dto.balanceMinorUnits !== b.dto.balanceMinorUnits) {
          return a.dto.balanceMinorUnits - b.dto.balanceMinorUnits;
        }
        return b.dto.interestRateBps - a.dto.interestRateBps;
      }
      if (a.dto.interestRateBps !== b.dto.interestRateBps) {
        return b.dto.interestRateBps - a.dto.interestRateBps;
      }
      return a.dto.balanceMinorUnits - b.dto.balanceMinorUnits;
    });

    return sorted.map((entry, idx) => ({
      debtId: entry.simId,
      name: entry.dto.name,
      rank: idx + 1,
      isFocusDebt: idx === 0,
      startingBalanceMinorUnits: BigInt(entry.dto.balanceMinorUnits),
      accruedInterestMinorUnits: BigInt(0),
      minimumPaymentMinorUnits: BigInt(entry.dto.minimumPaymentMinorUnits),
      extraPaymentMinorUnits: BigInt(0),
      totalPaymentMinorUnits: BigInt(entry.dto.minimumPaymentMinorUnits),
      endingBalanceMinorUnits: BigInt(entry.dto.balanceMinorUnits),
    }));
  }, [activeSimulation, unifiedActiveItems, strategy]);

  function handleBudgetDraftChange(nextValue: string) {
    setBudgetDraftByCurrency((prev) => ({
      ...prev,
      [activeCurrency]: nextValue,
    }));

    const parsed = parseMoneyInputToMinorUnits(
      nextValue,
      currencyMinorUnits,
      locale,
      { allowZero: true },
    );
    if (parsed.ok) {
      setBudgetMinorByCurrency((prev) => ({
        ...prev,
        [activeCurrency]: parsed.minorUnitsAmount,
      }));
    }
  }

  function handleBudgetDraftBlur() {
    setBudgetDraftByCurrency((prev) => {
      const next = { ...prev };
      delete next[activeCurrency];
      return next;
    });
  }

  async function handleConfirmDelete() {
    if (!deletingDebt || isDeleting) {
      return;
    }

    setIsDeleting(true);
    try {
      const result = await deleteDebtAction(deletingDebt.id);
      if (!result.ok) {
        toast.error(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.deleteFailed"),
        );
        return;
      }

      toast.success(t("toast.deletedTitle"), {
        description: t("toast.deletedDescription", { name: result.data.name }),
      });
      setDeletingDebt(null);
      router.refresh();
    } catch {
      toast.error(t("errors.deleteFailed"));
    } finally {
      setIsDeleting(false);
    }
  }

  const totalDebtCountAllCurrencies =
    overview.standaloneDebts.length + overview.creditCardDebts.length;

  const interestSavedNumber = Number(comparison.interestSavedMinorUnits);

  const payoffDateText = !activeSimulation.valid
    ? t("kpis.payoffInsufficientBudget")
    : activeSimulation.capped
      ? t("kpis.payoffCapped")
      : activeSimulation.estimatedPayoffDate
        ? formatUtcPayoffDate(activeSimulation.estimatedPayoffDate, locale)
        : "—";

  const payoffMonthsSubtitle = !activeSimulation.valid
    ? t("kpis.shortfallSubtitle", {
        amount: formatMinorUnitsAsCurrency(
          Number(activeSimulation.shortfallMinorUnits),
          activeCurrency,
          locale,
        ),
      })
    : activeSimulation.capped
      ? t("kpis.cappedSubtitle", { months: activeSimulation.payoffMonths })
      : t("kpis.monthsCount", { count: activeSimulation.payoffMonths });

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1.5 text-start">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {t("header.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("header.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableCurrencies.length > 1 ? (
            <fieldset
              className="m-0 flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 p-1"
              aria-label={t("currencySelectorLabel")}
            >
              {availableCurrencies.map((currency) => {
                const isSelected = currency === activeCurrency;
                return (
                  <Button
                    key={currency}
                    type="button"
                    size="xs"
                    variant={isSelected ? "default" : "ghost"}
                    className="font-mono"
                    onPress={() => setSelectedCurrencyState(currency)}
                  >
                    {currency}
                  </Button>
                );
              })}
            </fieldset>
          ) : null}

          <Button
            type="button"
            className="gap-1.5"
            onPress={() => {
              setEditingDebt(null);
              setIsDebtFormOpen(true);
            }}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            <span>{t("actions.addDebt")}</span>
          </Button>
        </div>
      </div>

      {totalDebtCountAllCurrencies === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12">
            <Empty className="border-none p-0">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <TrendingDownIcon className="size-5" aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t("empty.title")}</EmptyTitle>
                <EmptyDescription>{t("empty.description")}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent className="flex-row flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  className="gap-1.5"
                  onPress={() => {
                    setEditingDebt(null);
                    setIsDebtFormOpen(true);
                  }}
                >
                  <PlusIcon className="size-4" aria-hidden="true" />
                  <span>{t("actions.addDebt")}</span>
                </Button>
                <Link
                  href="/accounts"
                  className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {t("empty.manageAccounts")}
                </Link>
              </EmptyContent>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="gap-1.5">
              <CardHeader className="pb-1 text-start">
                <CardDescription>{t("kpis.totalDebt")}</CardDescription>
                <CardTitle className="font-mono text-2xl tabular-nums">
                  {formatMinorUnitsAsCurrency(
                    totalDebtMinorUnits,
                    activeCurrency,
                    locale,
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-start text-xs text-muted-foreground">
                {t("kpis.activeDebtsCount", {
                  count: unifiedActiveItems.length,
                })}
              </CardContent>
            </Card>

            <Card className="gap-1.5">
              <CardHeader className="pb-1 text-start">
                <CardDescription>{t("kpis.totalMinimums")}</CardDescription>
                <CardTitle className="font-mono text-2xl tabular-nums">
                  {formatMinorUnitsAsCurrency(
                    totalMinimumsMinorUnits,
                    activeCurrency,
                    locale,
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-start text-xs text-muted-foreground">
                {hasAnyUnconfiguredCardMin
                  ? t("kpis.includesEstimatedCardMin")
                  : t("kpis.monthlyBaseline")}
              </CardContent>
            </Card>

            <Card className="gap-1.5">
              <CardHeader className="pb-1 text-start">
                <CardDescription>{t("kpis.estimatedPayoff")}</CardDescription>
                <CardTitle className="text-2xl">{payoffDateText}</CardTitle>
              </CardHeader>
              <CardContent className="text-start text-xs text-muted-foreground">
                {payoffMonthsSubtitle}
              </CardContent>
            </Card>

            <Card className="gap-1.5">
              <CardHeader className="pb-1 text-start">
                <CardDescription>{t("kpis.interestSaved")}</CardDescription>
                <CardTitle
                  className={cn(
                    "font-mono text-2xl tabular-nums",
                    interestSavedNumber > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-foreground",
                  )}
                >
                  {formatMinorUnitsAsCurrency(
                    Math.max(0, interestSavedNumber),
                    activeCurrency,
                    locale,
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-start text-xs text-muted-foreground">
                {comparison.monthsSaved > 0
                  ? t("kpis.monthsSavedNote", {
                      months: comparison.monthsSaved,
                    })
                  : t("kpis.avalancheVsSnowball")}
              </CardContent>
            </Card>
          </div>

          <Card className="gap-5">
            <CardHeader className="flex flex-col gap-4 border-b border-border/70 pb-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex flex-col gap-2 text-start">
                <CardTitle className="text-lg">
                  {t("simulator.title")}
                </CardTitle>
                <Tabs
                  selectedKey={strategy}
                  onSelectionChange={(key) => {
                    if (key === "snowball" || key === "avalanche") {
                      setStrategy(key);
                    }
                  }}
                >
                  <TabsList>
                    <TabsTrigger id="snowball">
                      {t("strategies.snowball.label")}
                    </TabsTrigger>
                    <TabsTrigger id="avalanche">
                      {t("strategies.avalanche.label")}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
                <CardDescription>
                  {t(`strategies.${strategy}.description`)}
                </CardDescription>
              </div>

              <div className="w-full sm:w-72">
                <TextField
                  name="monthlyDebtBudget"
                  aria-label={t("simulator.monthlyBudgetLabel")}
                  value={budgetInputValue}
                  isInvalid={!activeSimulation.valid}
                  onChange={handleBudgetDraftChange}
                  onBlur={handleBudgetDraftBlur}
                >
                  <FieldLabel>{t("simulator.monthlyBudgetLabel")}</FieldLabel>
                  <InputGroup>
                    <span className="flex h-full shrink-0 items-center border-e border-input bg-muted/40 ps-3 pe-2.5 text-sm font-medium text-muted-foreground select-none">
                      {currencySymbol}
                    </span>
                    <TextInput
                      inputMode={
                        currencyMinorUnits === 0 ? "numeric" : "decimal"
                      }
                      dir="ltr"
                      className="text-start font-mono tabular-nums"
                    />
                    <span className="flex h-full shrink-0 items-center ps-2 pe-3 text-xs font-semibold text-muted-foreground select-none">
                      {activeCurrency}
                    </span>
                  </InputGroup>
                  {activeSimulation.valid ? (
                    <FieldDescription>
                      {extraBudgetMinorUnits > 0
                        ? t("simulator.extraAboveMinimums", {
                            extra: formatMinorUnitsAsCurrency(
                              extraBudgetMinorUnits,
                              activeCurrency,
                              locale,
                            ),
                          })
                        : t("simulator.atMinimumsOnly")}
                    </FieldDescription>
                  ) : (
                    <FieldMessage>
                      {t("simulator.belowMinimumsError", {
                        minimum: formatMinorUnitsAsCurrency(
                          totalMinimumsMinorUnits,
                          activeCurrency,
                          locale,
                        ),
                      })}
                    </FieldMessage>
                  )}
                </TextField>
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-5">
              {strategy === "avalanche" && hasAnyZeroAprDebt ? (
                <Alert>
                  <InfoIcon className="size-4" aria-hidden="true" />
                  <AlertTitle>{t("simulator.zeroAprHintTitle")}</AlertTitle>
                  <AlertDescription>
                    {t("simulator.zeroAprHintDescription")}
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {(["snowball", "avalanche"] as const).map((itemStrategy) => {
                  const sim =
                    itemStrategy === "snowball"
                      ? comparison.snowball
                      : comparison.avalanche;
                  const isActive = strategy === itemStrategy;
                  const showSavingsBadge =
                    itemStrategy === "avalanche" &&
                    sim.valid &&
                    interestSavedNumber > 0;

                  return (
                    <div
                      key={itemStrategy}
                      className={cn(
                        "flex flex-col gap-3 rounded-xl border p-4 text-start transition-colors",
                        isActive
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {t(`strategies.${itemStrategy}.label`)}
                          </span>
                          {isActive ? (
                            <Badge variant="default">
                              {t("comparison.activeBadge")}
                            </Badge>
                          ) : null}
                        </div>
                        {showSavingsBadge ? (
                          <Badge
                            variant="secondary"
                            className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          >
                            <SparklesIcon
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>
                              {t("comparison.savesBadge", {
                                amount: formatMinorUnitsAsCurrency(
                                  interestSavedNumber,
                                  activeCurrency,
                                  locale,
                                ),
                              })}
                            </span>
                          </Badge>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-muted-foreground">
                            {t("comparison.monthsToDebtFree")}
                          </span>
                          <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                            {sim.valid
                              ? sim.capped
                                ? `${sim.payoffMonths}+`
                                : sim.payoffMonths
                              : "—"}
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-muted-foreground">
                            {t("comparison.totalInterest")}
                          </span>
                          <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                            {sim.valid
                              ? formatMinorUnitsAsCurrency(
                                  Number(sim.totalInterestMinorUnits),
                                  activeCurrency,
                                  locale,
                                )
                              : "—"}
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-muted-foreground">
                            {t("comparison.totalPaid")}
                          </span>
                          <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                            {sim.valid
                              ? formatMinorUnitsAsCurrency(
                                  Number(sim.totalPaidMinorUnits),
                                  activeCurrency,
                                  locale,
                                )
                              : "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeSimulation.valid ? (
                <DebtPayoffChart
                  currencyCode={activeCurrency}
                  locale={locale}
                  activeStrategy={strategy}
                  snowballTimeline={comparison.snowball.balanceTimeline}
                  avalancheTimeline={comparison.avalanche.balanceTimeline}
                  snowballLabel={t("strategies.snowball.label")}
                  avalancheLabel={t("strategies.avalanche.label")}
                  monthAxisLabel={(month) => t("chart.monthTick", { month })}
                />
              ) : null}
            </CardContent>
          </Card>

          <Card className="gap-4">
            <CardHeader className="text-start">
              <CardTitle className="text-lg">{t("actionPlan.title")}</CardTitle>
              <CardDescription>
                {t("actionPlan.subtitle", {
                  strategy: t(`strategies.${strategy}.label`),
                })}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {actionPlanRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("actionPlan.allPaidInCurrency", {
                    currency: activeCurrency,
                  })}
                </p>
              ) : (
                actionPlanRows.map((planRow) => {
                  const sourceItem = itemBySimId.get(planRow.debtId);
                  if (!sourceItem) {
                    return null;
                  }

                  const payoffMonth = payoffMonthBySimId.get(planRow.debtId);
                  const isFocus = planRow.isFocusDebt && activeSimulation.valid;
                  const isCard = sourceItem.kind === "credit_card";
                  const aprFormatted = formatAprBps(sourceItem.interestRateBps);

                  return (
                    <div
                      key={planRow.debtId}
                      className={cn(
                        "flex flex-col gap-3 rounded-xl border p-4 text-start transition-colors lg:flex-row lg:items-center lg:justify-between",
                        isFocus
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card",
                      )}
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={isFocus ? "default" : "secondary"}
                            className="font-mono tabular-nums"
                          >
                            #{planRow.rank}
                          </Badge>
                          {isFocus ? (
                            <Badge
                              variant="secondary"
                              className="bg-primary/15 text-primary"
                            >
                              {t("actionPlan.focusBadge")}
                            </Badge>
                          ) : null}
                          <span className="truncate text-base font-semibold text-foreground">
                            {sourceItem.name}
                          </span>
                          <Badge variant="outline" className="gap-1">
                            {isCard ? (
                              <CreditCardIcon
                                className="size-3"
                                aria-hidden="true"
                              />
                            ) : (
                              <LandmarkIcon
                                className="size-3"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {isCard
                                ? t("badges.creditCard")
                                : t("badges.loan")}
                            </span>
                          </Badge>
                          <Badge
                            variant="outline"
                            className="font-mono tabular-nums"
                          >
                            {t("badges.aprRate", { apr: aprFormatted })}
                          </Badge>
                          {payoffMonth ? (
                            <Badge variant="secondary" className="tabular-nums">
                              {t("badges.payoffMonth", { month: payoffMonth })}
                            </Badge>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span>
                            {t("actionPlan.balanceLabel")}:{" "}
                            <strong className="font-mono font-semibold text-foreground tabular-nums">
                              {formatMinorUnitsAsCurrency(
                                sourceItem.balanceMinorUnits,
                                sourceItem.currencyCode,
                                locale,
                              )}
                            </strong>
                          </span>
                          {!isCard && sourceItem.lender ? (
                            <span>
                              {t("actionPlan.lenderLabel")}: {sourceItem.lender}
                            </span>
                          ) : null}
                          {sourceItem.dueDay ? (
                            <span className="inline-flex items-center gap-1">
                              <CalendarIcon
                                className="size-3"
                                aria-hidden="true"
                              />
                              {t("actionPlan.dueDay", {
                                day: sourceItem.dueDay,
                              })}
                            </span>
                          ) : null}
                          {isCard && !sourceItem.hasConfiguredMinimumPayment ? (
                            <span className="text-amber-600 dark:text-amber-400">
                              {t("actionPlan.estimatedMinimumNote")}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
                        <div className="flex flex-col items-start gap-0.5 lg:items-end lg:text-end">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {t("actionPlan.thisMonthPayment")}
                          </span>
                          <span className="font-mono text-base font-semibold text-foreground tabular-nums">
                            {formatMinorUnitsAsCurrency(
                              Number(planRow.totalPaymentMinorUnits),
                              sourceItem.currencyCode,
                              locale,
                            )}
                          </span>
                          {planRow.extraPaymentMinorUnits > BigInt(0) ? (
                            <span className="font-mono text-[11px] text-primary tabular-nums">
                              {t("actionPlan.minPlusExtra", {
                                min: formatMinorUnitsAsCurrency(
                                  Number(planRow.minimumPaymentMinorUnits),
                                  sourceItem.currencyCode,
                                  locale,
                                ),
                                extra: formatMinorUnitsAsCurrency(
                                  Number(planRow.extraPaymentMinorUnits),
                                  sourceItem.currencyCode,
                                  locale,
                                ),
                              })}
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              {t("actionPlan.minimumOnly")}
                            </span>
                          )}
                        </div>

                        {isCard ? (
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="gap-1.5"
                              onPress={() => setEditingCardTerms(sourceItem)}
                            >
                              <PencilIcon
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>{t("actions.editCardTerms")}</span>
                            </Button>
                            <Link
                              href="/accounts"
                              className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                            >
                              {t("actions.goToAccounts")}
                            </Link>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant={isFocus ? "default" : "outline"}
                              className="gap-1.5"
                              onPress={() =>
                                setPaymentTarget({
                                  debt: sourceItem,
                                  recommendedMinorUnits: activeSimulation.valid
                                    ? Number(planRow.totalPaymentMinorUnits)
                                    : sourceItem.minimumPaymentMinorUnits,
                                })
                              }
                            >
                              <ReceiptIcon
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>{t("actions.logPayment")}</span>
                            </Button>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              aria-label={t("actions.editAriaLabel", {
                                name: sourceItem.name,
                              })}
                              onPress={() => {
                                setEditingDebt(sourceItem);
                                setIsDebtFormOpen(true);
                              }}
                            >
                              <PencilIcon
                                className="size-4"
                                aria-hidden="true"
                              />
                            </Button>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              className="text-muted-foreground hover:text-destructive"
                              aria-label={t("actions.deleteAriaLabel", {
                                name: sourceItem.name,
                              })}
                              onPress={() => setDeletingDebt(sourceItem)}
                            >
                              <Trash2Icon
                                className="size-4"
                                aria-hidden="true"
                              />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {paidOffStandaloneInCurrency.length > 0 ? (
                <div className="mt-2 flex flex-col gap-2 border-t border-border/70 pt-4 text-start">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {t("actionPlan.paidOffHeading")}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {paidOffStandaloneInCurrency.map((debt) => (
                      <div
                        key={debt.id}
                        className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/30 px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium text-foreground">
                          {debt.name}
                        </span>
                        <Badge variant="secondary">{t("badges.paidOff")}</Badge>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={t("actions.editAriaLabel", {
                            name: debt.name,
                          })}
                          onPress={() => {
                            setEditingDebt(debt);
                            setIsDebtFormOpen(true);
                          }}
                        >
                          <PencilIcon className="size-3" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={t("actions.deleteAriaLabel", {
                            name: debt.name,
                          })}
                          onPress={() => setDeletingDebt(debt)}
                        >
                          <Trash2Icon className="size-3" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </>
      )}

      <DebtFormDialog
        locale={locale}
        defaultCurrency={activeCurrency}
        isOpen={isDebtFormOpen}
        editingDebt={editingDebt}
        onOpenChange={(open) => {
          setIsDebtFormOpen(open);
          if (!open) {
            setEditingDebt(null);
          }
        }}
      />

      <CreditCardDebtTermsDialog
        locale={locale}
        isOpen={editingCardTerms !== null}
        card={editingCardTerms}
        onOpenChange={(open) => {
          if (!open) {
            setEditingCardTerms(null);
          }
        }}
      />

      <LogDebtPaymentDialog
        locale={locale}
        isOpen={paymentTarget !== null}
        debt={paymentTarget?.debt ?? null}
        recommendedPaymentMinorUnits={
          paymentTarget?.recommendedMinorUnits ?? null
        }
        onOpenChange={(open) => {
          if (!open) {
            setPaymentTarget(null);
          }
        }}
      />

      <AlertDialog
        isOpen={deletingDebt !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeletingDebt(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start">
            <AlertDialogTitle>{t("deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDialog.description", {
                name: deletingDebt?.name ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDeleting}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isDeleting}
              onPress={handleConfirmDelete}
            >
              {isDeleting
                ? t("deleteDialog.deleting")
                : t("deleteDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
