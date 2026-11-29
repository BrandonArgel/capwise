"use client";

import {
  CalendarIcon,
  CheckCircle2Icon,
  ClockIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { formatPercentageUnits } from "@/features/budget-periods/lib/budget-percentage-math";
import type {
  BudgetCategoryOverviewDto,
  FixedExpenseDto,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import {
  type CurrencyCode,
  formatMinorUnitsAsCurrency,
} from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";

interface CategoryDetailPanelProps {
  category: BudgetCategoryOverviewDto;
  currencyCode: CurrencyCode;
  locale: Locale;
  onAddFixedExpense: (categoryId: string) => void;
  onEditFixedExpense: (expense: FixedExpenseDto) => void;
  onDeleteFixedExpense: (expense: FixedExpenseDto) => void;
  onPayFixedExpense: (expense: FixedExpenseDto) => void;
}

export function CategoryDetailPanel({
  category,
  currencyCode,
  locale,
  onAddFixedExpense,
  onEditFixedExpense,
  onDeleteFixedExpense,
  onPayFixedExpense,
}: CategoryDetailPanelProps) {
  const t = useTranslations("features.budgetPeriods");
  const isOverBudget = category.availableMinorUnits < 0;
  const hasActiveInstallments = category.activeInstallmentsMinorUnits > 0;

  return (
    <Card className="h-full gap-5">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5 text-start">
          <div className="flex flex-wrap items-center gap-2">
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: category.color }}
            />
            <CardTitle className="truncate text-xl">{category.name}</CardTitle>
            <Badge variant="secondary" className="tabular-nums">
              {formatPercentageUnits(category.percentageBps)}%
            </Badge>
          </div>
          <CardDescription>
            {t("categoryPanel.utilizationSummary", {
              percent: category.utilizationPercent,
            })}
          </CardDescription>
        </div>

        <Button
          type="button"
          size="sm"
          className="shrink-0 gap-1.5"
          onPress={() => onAddFixedExpense(category.categoryId)}
        >
          <PlusIcon className="size-3.5" aria-hidden="true" />
          <span>{t("fixedExpenses.actions.addButton")}</span>
        </Button>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 text-start">
        <dl
          className={cn(
            "grid grid-cols-2 gap-3",
            hasActiveInstallments ? "sm:grid-cols-5" : "sm:grid-cols-4",
          )}
        >
          <div className="flex flex-col gap-1 rounded-xl border border-border bg-muted/30 p-3">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("categoryPanel.allocated")}
            </dt>
            <dd className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                category.allocatedMinorUnits,
                currencyCode,
                locale,
              )}
            </dd>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-border bg-muted/30 p-3">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("categoryPanel.pendingFixed")}
            </dt>
            <dd className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                category.pendingFixedMinorUnits,
                currencyCode,
                locale,
              )}
            </dd>
          </div>

          {hasActiveInstallments ? (
            <div className="flex flex-col gap-1 rounded-xl border border-border bg-muted/30 p-3">
              <dt className="text-xs font-medium text-muted-foreground">
                {t("categoryPanel.activeInstallments")}
              </dt>
              <dd className="font-mono text-sm font-semibold text-foreground tabular-nums">
                {formatMinorUnitsAsCurrency(
                  category.activeInstallmentsMinorUnits,
                  currencyCode,
                  locale,
                )}
              </dd>
            </div>
          ) : null}

          <div className="flex flex-col gap-1 rounded-xl border border-border bg-muted/30 p-3">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("categoryPanel.spent")}
            </dt>
            <dd className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                category.spentMinorUnits,
                currencyCode,
                locale,
              )}
            </dd>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-border bg-muted/30 p-3">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("categoryPanel.available")}
            </dt>
            <dd
              className={cn(
                "font-mono text-sm font-semibold tabular-nums",
                isOverBudget ? "text-destructive" : "text-foreground",
              )}
            >
              {formatMinorUnitsAsCurrency(
                category.availableMinorUnits,
                currencyCode,
                locale,
              )}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              {t("fixedExpenses.heading")}
            </h3>
            <span className="text-xs text-muted-foreground">
              {t("fixedExpenses.count", {
                count: category.fixedExpenses.length,
              })}
            </span>
          </div>

          {category.fixedExpenses.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-4 sm:flex-row sm:items-center">
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-medium text-foreground">
                  {t("fixedExpenses.emptyTitle")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("fixedExpenses.emptyDescription")}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 gap-1.5"
                onPress={() => onAddFixedExpense(category.categoryId)}
              >
                <PlusIcon className="size-3.5" aria-hidden="true" />
                <span>{t("fixedExpenses.actions.addButton")}</span>
              </Button>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {category.fixedExpenses.map((expense) => (
                <li
                  key={expense.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:py-2.5"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-start">
                    <span className="min-w-0 truncate text-sm font-medium text-foreground">
                      {expense.name}
                    </span>
                    <Badge
                      variant={
                        expense.isPaidInCurrentPeriod ? "secondary" : "outline"
                      }
                      className="shrink-0 gap-1"
                    >
                      {expense.isPaidInCurrentPeriod ? (
                        <CheckCircle2Icon
                          className="size-3"
                          aria-hidden="true"
                        />
                      ) : (
                        <ClockIcon className="size-3" aria-hidden="true" />
                      )}
                      <span>
                        {expense.isPaidInCurrentPeriod
                          ? t("fixedExpenses.status.paid")
                          : t("fixedExpenses.status.pending")}
                      </span>
                    </Badge>
                    {expense.dueDay !== null ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs whitespace-nowrap text-muted-foreground">
                        <CalendarIcon className="size-3" aria-hidden="true" />
                        <span>
                          {t("fixedExpenses.dueDayLabel", {
                            day: expense.dueDay,
                          })}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                    <span className="font-mono text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
                      {formatMinorUnitsAsCurrency(
                        expense.amountMinorUnits,
                        currencyCode,
                        locale,
                      )}
                    </span>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {!expense.isPaidInCurrentPeriod ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="whitespace-nowrap"
                          onPress={() => onPayFixedExpense(expense)}
                        >
                          {t("fixedExpenses.actions.markAsPaid")}
                        </Button>
                      ) : null}

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t("fixedExpenses.actions.editAriaLabel", {
                          name: expense.name,
                        })}
                        onPress={() => onEditFixedExpense(expense)}
                      >
                        <PencilIcon className="size-3.5" aria-hidden="true" />
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t("fixedExpenses.actions.deleteAriaLabel", {
                          name: expense.name,
                        })}
                        onPress={() => onDeleteFixedExpense(expense)}
                      >
                        <Trash2Icon
                          className="size-3.5 text-destructive"
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
