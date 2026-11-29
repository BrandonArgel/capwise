"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import type { AccountDto } from "@/features/accounts/schemas/account-schema";
import { BudgetWheel } from "@/features/budget-periods/components/budget-wheel";
import { CategoryDetailPanel } from "@/features/budget-periods/components/category-detail-panel";
import { FixedExpenseDialog } from "@/features/budget-periods/components/fixed-expense-dialog";
import { PeriodIncomeDialog } from "@/features/budget-periods/components/period-income-dialog";
import { RecentTransactionsCard } from "@/features/budget-periods/components/recent-transactions-card";
import { formatPercentageUnits } from "@/features/budget-periods/lib/budget-percentage-math";
import type {
  DashboardOverviewDto,
  DashboardTransactionDto,
  FixedExpenseDto,
} from "@/features/budget-periods/schemas/fixed-expense-schema";
import { deleteFixedExpenseAction } from "@/features/budget-periods/server/actions";
import { formatAccountingDateRange } from "@/features/budget-periods/utils/budget-math";
import { ExpenseFormDialog } from "@/features/transactions/components/expense-form-dialog";
import { deleteExpenseAction } from "@/features/transactions/server/actions";
import { formatMinorUnitsAsCurrency } from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

interface DashboardOverviewProps {
  locale: Locale;
  userName: string;
  overview: DashboardOverviewDto;
  eligibleAccounts: AccountDto[];
}

export function DashboardOverview({
  locale,
  userName,
  overview,
  eligibleAccounts,
}: DashboardOverviewProps) {
  const tDashboard = useTranslations("pages.dashboard");
  const tBudget = useTranslations("features.budgetPeriods");
  const tTransactions = useTranslations("features.transactions");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null,
  );
  const [isFixedDialogOpen, setIsFixedDialogOpen] = useState(false);
  const [dialogCategoryId, setDialogCategoryId] = useState<string>(
    overview.categories[0]?.categoryId ?? "",
  );
  const [editingExpense, setEditingExpense] = useState<FixedExpenseDto | null>(
    null,
  );
  const [deletingExpense, setDeletingExpense] =
    useState<FixedExpenseDto | null>(null);
  const [isDeletingFixed, setIsDeletingFixed] = useState(false);

  const [isExpenseDialogOpen, setIsExpenseDialogOpen] = useState(false);
  const [isIncomeDialogOpen, setIsIncomeDialogOpen] = useState(false);
  const [prefillFixedExpense, setPrefillFixedExpense] =
    useState<FixedExpenseDto | null>(null);
  const [deletingTransaction, setDeletingTransaction] =
    useState<DashboardTransactionDto | null>(null);
  const [isDeletingTransaction, setIsDeletingTransaction] = useState(false);

  const period = overview.period;
  const currencyCode = period?.currencyCode ?? "USD";
  const liquidAccounts = eligibleAccounts.filter(
    (account) => account.type === "cash" || account.type === "debit",
  );

  const activeDetailCategory =
    (selectedCategoryId
      ? overview.categories.find((c) => c.categoryId === selectedCategoryId)
      : null) ??
    overview.categories[0] ??
    null;

  const selectedCategoryName = selectedCategoryId
    ? (overview.categories.find((c) => c.categoryId === selectedCategoryId)
        ?.name ?? null)
    : null;

  function handleOpenCreateFixedExpense(categoryId: string) {
    setEditingExpense(null);
    setDialogCategoryId(categoryId);
    setIsFixedDialogOpen(true);
  }

  function handleOpenEditFixedExpense(expense: FixedExpenseDto) {
    setEditingExpense(expense);
    setDialogCategoryId(expense.categoryId);
    setIsFixedDialogOpen(true);
  }

  function handleOpenLogExpense(fixedExpense: FixedExpenseDto | null) {
    setPrefillFixedExpense(fixedExpense);
    setIsExpenseDialogOpen(true);
  }

  async function handleConfirmDeleteFixed() {
    if (!deletingExpense || isDeletingFixed) {
      return;
    }

    setIsDeletingFixed(true);
    try {
      const result = await deleteFixedExpenseAction(deletingExpense.id);
      if (!result.ok) {
        toast.error(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : tBudget("errors.delete_failed"),
        );
        return;
      }

      toast.success(tBudget("toast.deletedTitle"), {
        description: tBudget("toast.deletedDescription", {
          name: deletingExpense.name,
        }),
      });
      setDeletingExpense(null);
      router.refresh();
    } catch {
      toast.error(tBudget("errors.delete_failed"));
    } finally {
      setIsDeletingFixed(false);
    }
  }

  async function handleConfirmDeleteTransaction() {
    if (!deletingTransaction || isDeletingTransaction) {
      return;
    }

    setIsDeletingTransaction(true);
    try {
      const result = await deleteExpenseAction(deletingTransaction.id);
      if (!result.ok) {
        toast.error(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : tTransactions("errors.delete_failed"),
        );
        return;
      }

      toast.success(tTransactions("toast.deletedTitle"), {
        description: tTransactions("toast.deletedDescription", {
          amount: formatMinorUnitsAsCurrency(
            deletingTransaction.amountMinorUnits,
            deletingTransaction.currencyCode,
            locale,
          ),
        }),
      });
      setDeletingTransaction(null);
      router.refresh();
    } catch {
      toast.error(tTransactions("errors.delete_failed"));
    } finally {
      setIsDeletingTransaction(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1.5 text-start">
          {period ? (
            <Badge variant="outline" className="w-fit">
              {formatAccountingDateRange(
                period.startDate,
                period.endDate,
                locale,
              )}
            </Badge>
          ) : null}
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {tDashboard("greeting", { name: userName })}
          </h1>
          <p className="text-sm text-muted-foreground">
            {tDashboard("subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {period && overview.categories.length > 0 ? (
            <Button
              type="button"
              size="lg"
              className="gap-2"
              onPress={() => handleOpenLogExpense(null)}
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              <span>{tDashboard("actions.logExpense")}</span>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="gap-2 py-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {tDashboard("kpis.income")}
            </CardTitle>
            {period ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={tBudget("incomeDialog.triggerAriaLabel")}
                onPress={() => setIsIncomeDialogOpen(true)}
              >
                <PencilIcon className="size-3.5" aria-hidden="true" />
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="text-start">
            <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                overview.kpis.incomeMinorUnits,
                currencyCode,
                locale,
              )}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-2 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {tDashboard("kpis.committed")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 text-start">
            <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                overview.kpis.totalCommittedMinorUnits,
                currencyCode,
                locale,
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {overview.kpis.totalActiveInstallmentsMinorUnits > 0
                ? tDashboard("kpis.committedBreakdownWithMsi", {
                    spent: formatMinorUnitsAsCurrency(
                      overview.kpis.totalSpentMinorUnits,
                      currencyCode,
                      locale,
                    ),
                    pending: formatMinorUnitsAsCurrency(
                      overview.kpis.totalPendingFixedMinorUnits,
                      currencyCode,
                      locale,
                    ),
                    installments: formatMinorUnitsAsCurrency(
                      overview.kpis.totalActiveInstallmentsMinorUnits,
                      currencyCode,
                      locale,
                    ),
                  })
                : tDashboard("kpis.committedBreakdown", {
                    spent: formatMinorUnitsAsCurrency(
                      overview.kpis.totalSpentMinorUnits,
                      currencyCode,
                      locale,
                    ),
                    pending: formatMinorUnitsAsCurrency(
                      overview.kpis.totalPendingFixedMinorUnits,
                      currencyCode,
                      locale,
                    ),
                  })}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-2 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {tDashboard("kpis.available")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-start">
            <p
              className={cn(
                "font-mono text-2xl font-semibold tracking-tight tabular-nums",
                overview.kpis.totalAvailableMinorUnits < 0
                  ? "text-destructive"
                  : "text-foreground",
              )}
            >
              {formatMinorUnitsAsCurrency(
                overview.kpis.totalAvailableMinorUnits,
                currencyCode,
                locale,
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {overview.categories.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="gap-5 lg:col-span-5">
            <CardHeader className="text-start">
              <CardTitle className="text-lg">
                {tBudget("wheel.cardTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <BudgetWheel
                mode="view"
                categories={overview.categories}
                totalAvailableMinorUnits={
                  overview.kpis.totalAvailableMinorUnits
                }
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={setSelectedCategoryId}
                currencyCode={currencyCode}
                locale={locale}
              />

              <ul className="flex flex-col gap-2">
                {overview.categories.map((category) => {
                  const isSelected = selectedCategoryId === category.categoryId;
                  const isOver = category.availableMinorUnits < 0;

                  return (
                    <li key={category.categoryId}>
                      <Button
                        type="button"
                        variant="ghost"
                        className={cn(
                          "h-auto w-full justify-between gap-3 rounded-xl border px-3 py-2.5 text-start",
                          isSelected
                            ? "border-primary bg-primary/10 hover:bg-primary/15"
                            : "border-border bg-card hover:bg-muted/50",
                        )}
                        onPress={() =>
                          setSelectedCategoryId(
                            isSelected ? null : category.categoryId,
                          )
                        }
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: category.color }}
                          />
                          <span className="truncate text-sm font-medium text-foreground">
                            {category.name}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatPercentageUnits(category.percentageBps)}%
                          </span>
                        </div>

                        <span
                          className={cn(
                            "shrink-0 font-mono text-xs font-semibold tabular-nums",
                            isOver ? "text-destructive" : "text-foreground",
                          )}
                        >
                          {formatMinorUnitsAsCurrency(
                            category.availableMinorUnits,
                            currencyCode,
                            locale,
                          )}
                        </span>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          <div className="lg:col-span-7">
            {activeDetailCategory ? (
              <CategoryDetailPanel
                category={activeDetailCategory}
                currencyCode={currencyCode}
                locale={locale}
                onAddFixedExpense={handleOpenCreateFixedExpense}
                onEditFixedExpense={handleOpenEditFixedExpense}
                onDeleteFixedExpense={setDeletingExpense}
                onPayFixedExpense={(expense) => handleOpenLogExpense(expense)}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      <RecentTransactionsCard
        locale={locale}
        transactions={overview.recentTransactions}
        selectedCategoryId={selectedCategoryId}
        selectedCategoryName={selectedCategoryName}
        onClearCategoryFilter={() => setSelectedCategoryId(null)}
        onDeleteTransaction={setDeletingTransaction}
      />

      {overview.categories.length > 0 ? (
        <FixedExpenseDialog
          locale={locale}
          currencyCode={currencyCode}
          categories={overview.categories}
          isOpen={isFixedDialogOpen}
          defaultCategoryId={dialogCategoryId}
          editingExpense={editingExpense}
          onOpenChange={setIsFixedDialogOpen}
        />
      ) : null}

      {period && overview.categories.length > 0 ? (
        <ExpenseFormDialog
          locale={locale}
          currencyCode={currencyCode}
          periodStartDate={period.startDate}
          periodEndDate={period.endDate}
          accounts={eligibleAccounts}
          categories={overview.categories}
          isOpen={isExpenseDialogOpen}
          defaultCategoryId={
            activeDetailCategory?.categoryId ??
            overview.categories[0]?.categoryId ??
            ""
          }
          prefillFixedExpense={prefillFixedExpense}
          onOpenChange={(open) => {
            setIsExpenseDialogOpen(open);
            if (!open) {
              setPrefillFixedExpense(null);
            }
          }}
        />
      ) : null}

      {period ? (
        <PeriodIncomeDialog
          locale={locale}
          currencyCode={currencyCode}
          currentIncomeMinorUnits={period.incomeMinorUnits}
          liquidAccounts={liquidAccounts}
          isOpen={isIncomeDialogOpen}
          onOpenChange={setIsIncomeDialogOpen}
        />
      ) : null}

      <AlertDialog
        isOpen={deletingExpense !== null}
        isKeyboardDismissDisabled={isDeletingFixed}
        onOpenChange={(open) => {
          if (!open && !isDeletingFixed) {
            setDeletingExpense(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>
              {tBudget("fixedExpenses.deleteDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tBudget("fixedExpenses.deleteDialog.description", {
                name: deletingExpense?.name ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDeletingFixed}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isDeletingFixed}
              onPress={handleConfirmDeleteFixed}
            >
              {isDeletingFixed
                ? tBudget("fixedExpenses.deleteDialog.confirming")
                : tBudget("fixedExpenses.deleteDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isOpen={deletingTransaction !== null}
        isKeyboardDismissDisabled={isDeletingTransaction}
        onOpenChange={(open) => {
          if (!open && !isDeletingTransaction) {
            setDeletingTransaction(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>
              {tTransactions("deleteDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tTransactions("deleteDialog.description", {
                description:
                  deletingTransaction?.note ||
                  deletingTransaction?.categoryName ||
                  tBudget("recentTransactions.untitledExpense"),
                amount: deletingTransaction
                  ? formatMinorUnitsAsCurrency(
                      deletingTransaction.amountMinorUnits,
                      deletingTransaction.currencyCode,
                      locale,
                    )
                  : "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDeletingTransaction}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isDeletingTransaction}
              onPress={handleConfirmDeleteTransaction}
            >
              {isDeletingTransaction
                ? tTransactions("deleteDialog.confirming")
                : tTransactions("deleteDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
