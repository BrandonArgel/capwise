"use client";

import { ReceiptTextIcon, Trash2Icon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DashboardTransactionDto } from "@/features/budget-periods/schemas/fixed-expense-schema";
import { formatAccountingDate } from "@/features/budget-periods/utils/budget-math";
import { formatMinorUnitsAsCurrency } from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/empty";

interface RecentTransactionsCardProps {
  locale: Locale;
  transactions: DashboardTransactionDto[];
  selectedCategoryId: string | null;
  selectedCategoryName: string | null;
  onClearCategoryFilter: () => void;
  onDeleteTransaction: (tx: DashboardTransactionDto) => void;
}

export function RecentTransactionsCard({
  locale,
  transactions,
  selectedCategoryId,
  selectedCategoryName,
  onClearCategoryFilter,
  onDeleteTransaction,
}: RecentTransactionsCardProps) {
  const t = useTranslations("features.budgetPeriods.recentTransactions");

  const filteredTransactions = selectedCategoryId
    ? transactions.filter((tx) => tx.categoryId === selectedCategoryId)
    : transactions;

  return (
    <Card className="w-full gap-4">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1 text-start">
          <CardTitle className="text-lg">{t("title")}</CardTitle>
          <CardDescription>
            {selectedCategoryName
              ? t("filteredSubtitle", { category: selectedCategoryName })
              : t("subtitle")}
          </CardDescription>
        </div>

        {selectedCategoryId ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit gap-1.5"
            onPress={onClearCategoryFilter}
          >
            <XIcon className="size-3.5" aria-hidden="true" />
            <span>{t("showAll")}</span>
          </Button>
        ) : null}
      </CardHeader>

      <CardContent>
        {filteredTransactions.length === 0 ? (
          <Empty className="border border-dashed border-border bg-muted/20 py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ReceiptTextIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>
                {selectedCategoryName
                  ? t("emptyFilteredTitle", { category: selectedCategoryName })
                  : t("emptyTitle")}
              </EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {filteredTransactions.map((tx) => (
              <li
                key={tx.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-start"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {tx.note || tx.categoryName || t("untitledExpense")}
                    </span>
                    {tx.categoryName ? (
                      <Badge variant="secondary">{tx.categoryName}</Badge>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {tx.accountName} ·{" "}
                    {formatAccountingDate(tx.occurredOn, locale)}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                    {formatMinorUnitsAsCurrency(
                      tx.amountMinorUnits,
                      tx.currencyCode,
                      locale,
                    )}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t("deleteAriaLabel", {
                      name: tx.note || tx.categoryName || t("untitledExpense"),
                    })}
                    onPress={() => onDeleteTransaction(tx)}
                  >
                    <Trash2Icon
                      className="size-3.5 text-destructive"
                      aria-hidden="true"
                    />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
