"use client";

import {
  CalendarIcon,
  CheckCircle2Icon,
  CreditCardIcon,
  FastForwardIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { formatAccountingDate } from "@/features/budget-periods/utils/budget-math";
import type { InstallmentPlanDto } from "@/features/installments/schemas/installment-schema";
import { formatMinorUnitsAsCurrency } from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Progress } from "@/shared/ui/progress";

interface InstallmentCardProps {
  plan: InstallmentPlanDto;
  locale: Locale;
  isBusy: boolean;
  onAdvance: (plan: InstallmentPlanDto) => void;
  onRequestSettle: (plan: InstallmentPlanDto) => void;
  onRequestDelete: (plan: InstallmentPlanDto) => void;
}

function formatPayoffMonth(yearMonth: string, locale: Locale): string {
  const parts = yearMonth.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!year || !month) {
    return yearMonth;
  }
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function InstallmentCard({
  plan,
  locale,
  isBusy,
  onAdvance,
  onRequestSettle,
  onRequestDelete,
}: InstallmentCardProps) {
  const t = useTranslations("features.installments");
  const isSettled = plan.status === "settled";
  const hasRemainderDifference =
    plan.firstInstallmentMinorUnits !== plan.baseInstallmentMinorUnits;

  return (
    <Card
      className={cn(
        "flex h-full flex-col justify-between gap-4",
        isSettled && "bg-muted/30 opacity-85",
      )}
    >
      <CardHeader className="flex flex-col gap-2.5 pb-0 text-start">
        <div className="w-full flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle className="truncate text-base font-semibold">
              {plan.description}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-foreground">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor:
                      plan.accountColor ?? "var(--color-primary)",
                  }}
                />
                <CreditCardIcon
                  className="size-3 shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{plan.accountName}</span>
              </span>

              {plan.categoryName ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-foreground">
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        plan.categoryColor ?? "var(--color-muted-foreground)",
                    }}
                  />
                  <TagIcon className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{plan.categoryName}</span>
                </span>
              ) : null}
            </div>
          </div>

          <Badge
            variant={isSettled ? "secondary" : "default"}
            className="shrink-0"
          >
            {isSettled ? t("status.settled") : t("status.active")}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 text-start">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-muted-foreground">
              {t("card.progressLabel", {
                paid: plan.paidInstallments,
                total: plan.totalInstallments,
              })}
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {plan.progressPercent}%
            </span>
          </div>
          <Progress
            value={plan.progressPercent}
            minValue={0}
            maxValue={100}
            aria-label={t("card.progressLabel", {
              paid: plan.paidInstallments,
              total: plan.totalInstallments,
            })}
          />
        </div>

        <dl className="grid grid-cols-2 gap-2.5 text-start">
          <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted/20 p-2.5">
            <dt className="text-[11px] font-medium text-muted-foreground">
              {isSettled ? t("card.monthlyBase") : t("card.currentInstallment")}
            </dt>
            <dd className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                isSettled
                  ? plan.baseInstallmentMinorUnits
                  : plan.currentInstallmentMinorUnits,
                plan.currencyCode,
                locale,
              )}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted/20 p-2.5">
            <dt className="text-[11px] font-medium text-muted-foreground">
              {t("card.remainingDebt")}
            </dt>
            <dd className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                plan.remainingAmountMinorUnits,
                plan.currencyCode,
                locale,
              )}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted/20 p-2.5">
            <dt className="text-[11px] font-medium text-muted-foreground">
              {t("card.totalPurchase")}
            </dt>
            <dd className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                plan.totalAmountMinorUnits,
                plan.currencyCode,
                locale,
              )}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted/20 p-2.5">
            <dt className="text-[11px] font-medium text-muted-foreground">
              {isSettled ? t("card.settledMonth") : t("card.estimatedPayoff")}
            </dt>
            <dd className="text-xs font-medium text-foreground">
              {formatPayoffMonth(plan.estimatedPayoffMonth, locale)}
            </dd>
          </div>
        </dl>

        {hasRemainderDifference && !isSettled && plan.paidInstallments === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("card.firstInstallmentNote", {
              first: formatMinorUnitsAsCurrency(
                plan.firstInstallmentMinorUnits,
                plan.currencyCode,
                locale,
              ),
              regular: formatMinorUnitsAsCurrency(
                plan.baseInstallmentMinorUnits,
                plan.currencyCode,
                locale,
              ),
            })}
          </p>
        ) : null}

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            {t("card.purchaseDate", {
              date: formatAccountingDate(plan.purchaseDate, locale),
            })}
          </span>
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        {!isSettled ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              isDisabled={isBusy}
              onPress={() => onAdvance(plan)}
            >
              <FastForwardIcon className="size-3.5" aria-hidden="true" />
              <span>{t("actions.advance")}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              isDisabled={isBusy}
              onPress={() => onRequestSettle(plan)}
            >
              <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
              <span>{t("actions.settle")}</span>
            </Button>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CheckCircle2Icon
              className="size-3.5 text-emerald-500"
              aria-hidden="true"
            />
            <span>{t("card.completedLabel")}</span>
          </span>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("actions.deleteAriaLabel", {
            description: plan.description,
          })}
          className="ms-auto text-muted-foreground hover:text-destructive"
          isDisabled={isBusy}
          onPress={() => onRequestDelete(plan)}
        >
          <Trash2Icon className="size-4" aria-hidden="true" />
        </Button>
      </CardFooter>
    </Card>
  );
}
