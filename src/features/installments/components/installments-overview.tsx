"use client";

import { CalendarClockIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { InstallmentCard } from "@/features/installments/components/installment-card";
import { InstallmentFormDialog } from "@/features/installments/components/installment-form-dialog";
import type {
  InstallmentPlanDto,
  InstallmentsOverviewDto,
} from "@/features/installments/schemas/installment-schema";
import {
  advanceInstallmentAction,
  deleteInstallmentPlanAction,
  settleInstallmentPlanAction,
} from "@/features/installments/server/actions";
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
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";

type StatusFilter = "all" | "active" | "settled";

interface InstallmentsOverviewProps {
  locale: Locale;
  overview: InstallmentsOverviewDto;
}

function formatMonthLabel(year: number, month: number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function InstallmentsOverview({
  locale,
  overview,
}: InstallmentsOverviewProps) {
  const t = useTranslations("features.installments");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [settlingPlan, setSettlingPlan] = useState<InstallmentPlanDto | null>(
    null,
  );
  const [deletingPlan, setDeletingPlan] = useState<InstallmentPlanDto | null>(
    null,
  );

  const filteredPlans = overview.plans.filter((plan) => {
    if (statusFilter === "all") {
      return true;
    }
    return plan.status === statusFilter;
  });

  let maxProjectionMinorUnits = 0;
  for (const point of overview.projection) {
    if (point.amountMinorUnits > maxProjectionMinorUnits) {
      maxProjectionMinorUnits = point.amountMinorUnits;
    }
  }

  async function handleAdvance(plan: InstallmentPlanDto) {
    setBusyPlanId(plan.id);
    try {
      const result = await advanceInstallmentAction(plan.id);
      if (!result.ok) {
        toast.error(t("errors.advance_failed"));
        return;
      }

      if (result.data.status === "settled") {
        toast.success(t("toast.settledTitle"), {
          description: t("toast.settledDescription", {
            description: plan.description,
          }),
        });
      } else {
        toast.success(t("toast.advancedTitle"), {
          description: t("toast.advancedDescription", {
            description: plan.description,
            paid: result.data.paidInstallments,
            total: plan.totalInstallments,
          }),
        });
      }
      router.refresh();
    } catch {
      toast.error(t("errors.advance_failed"));
    } finally {
      setBusyPlanId(null);
    }
  }

  async function handleConfirmSettle() {
    if (!settlingPlan) {
      return;
    }

    const plan = settlingPlan;
    setBusyPlanId(plan.id);
    try {
      const result = await settleInstallmentPlanAction(plan.id);
      if (!result.ok) {
        toast.error(t("errors.settle_failed"));
        return;
      }

      toast.success(t("toast.settledTitle"), {
        description: t("toast.settledDescription", {
          description: plan.description,
        }),
      });
      setSettlingPlan(null);
      router.refresh();
    } catch {
      toast.error(t("errors.settle_failed"));
    } finally {
      setBusyPlanId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingPlan) {
      return;
    }

    const plan = deletingPlan;
    setBusyPlanId(plan.id);
    try {
      const result = await deleteInstallmentPlanAction(plan.id);
      if (!result.ok) {
        toast.error(t("errors.delete_failed"));
        return;
      }

      toast.success(t("toast.deletedTitle"), {
        description: t("toast.deletedDescription", {
          description: plan.description,
        }),
      });
      setDeletingPlan(null);
      router.refresh();
    } catch {
      toast.error(t("errors.delete_failed"));
    } finally {
      setBusyPlanId(null);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1 text-start">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("header.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("header.description")}
          </p>
        </div>

        <Button
          type="button"
          className="shrink-0 gap-2 self-start sm:self-auto"
          onPress={() => setIsCreateOpen(true)}
        >
          <PlusIcon className="size-4" aria-hidden="true" />
          <span>{t("actions.add")}</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="gap-2 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t("kpis.monthlyCommitment")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-start">
            <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                overview.totalMonthlyCommitmentMinorUnits,
                overview.primaryCurrencyCode,
                locale,
              )}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-2 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t("kpis.remainingDebt")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-start">
            <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                overview.totalRemainingDebtMinorUnits,
                overview.primaryCurrencyCode,
                locale,
              )}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-2 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t("kpis.activePlans")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline gap-2 text-start">
            <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {overview.activePlansCount}
            </p>
            <span className="text-xs text-muted-foreground">
              {t("kpis.settledCount", { count: overview.settledPlansCount })}
            </span>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-4">
        <CardHeader className="text-start">
          <CardTitle className="text-lg">{t("projection.title")}</CardTitle>
          <CardDescription>{t("projection.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          {maxProjectionMinorUnits === 0 ? (
            <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-4 text-center">
              <p className="text-sm text-muted-foreground">
                {t("projection.empty")}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className="grid min-w-[640px] grid-cols-12 items-end gap-2 pt-4">
                {overview.projection.map((point, index) => {
                  const heightPercent =
                    point.amountMinorUnits > 0
                      ? Math.max(
                          8,
                          Math.round(
                            (point.amountMinorUnits * 100) /
                              maxProjectionMinorUnits,
                          ),
                        )
                      : 0;
                  const formattedValue = formatMinorUnitsAsCurrency(
                    point.amountMinorUnits,
                    overview.primaryCurrencyCode,
                    locale,
                  );

                  return (
                    <div
                      key={point.monthKey}
                      className="flex flex-col items-center gap-2"
                      title={`${formatMonthLabel(point.year, point.month, locale)} ${point.year}: ${formattedValue}`}
                    >
                      <span className="h-4 font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                        {point.amountMinorUnits > 0 ? formattedValue : "—"}
                      </span>
                      <div className="flex h-28 w-full items-end justify-center rounded-md bg-muted/30 p-1">
                        {heightPercent > 0 ? (
                          <div
                            className={cn(
                              "w-full rounded-sm transition-all",
                              index === 0 ? "bg-primary" : "bg-primary/70",
                            )}
                            style={{ height: `${heightPercent}%` }}
                          />
                        ) : null}
                      </div>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {formatMonthLabel(point.year, point.month, locale)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <fieldset
            aria-label={t("filters.ariaLabel")}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1"
          >
            {(["all", "active", "settled"] as const).map((filterKey) => {
              const isSelected = statusFilter === filterKey;
              return (
                <Button
                  key={filterKey}
                  type="button"
                  aria-pressed={isSelected}
                  variant={isSelected ? "default" : "ghost"}
                  size="sm"
                  className="h-7 px-3 text-xs"
                  onPress={() => setStatusFilter(filterKey)}
                >
                  {t(`filters.${filterKey}`)}
                </Button>
              );
            })}
          </fieldset>

          <span className="text-xs text-muted-foreground tabular-nums">
            {t("filters.showingCount", { count: filteredPlans.length })}
          </span>
        </div>

        {filteredPlans.length === 0 ? (
          <Card className="border-dashed bg-muted/20 py-12">
            <CardContent className="flex flex-col items-center justify-center gap-3 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <CalendarClockIcon className="size-6" aria-hidden="true" />
              </div>
              <div className="flex max-w-md flex-col gap-1">
                <p className="text-base font-semibold text-foreground">
                  {overview.plans.length === 0
                    ? t("empty.title")
                    : t("empty.filteredTitle")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {overview.plans.length === 0
                    ? t("empty.description")
                    : t("empty.filteredDescription")}
                </p>
              </div>
              {overview.plans.length === 0 ? (
                <Button
                  type="button"
                  className="mt-1 gap-2"
                  onPress={() => setIsCreateOpen(true)}
                >
                  <PlusIcon className="size-4" aria-hidden="true" />
                  <span>{t("actions.add")}</span>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPlans.map((plan) => (
              <InstallmentCard
                key={plan.id}
                plan={plan}
                locale={locale}
                isBusy={busyPlanId === plan.id}
                onAdvance={handleAdvance}
                onRequestSettle={setSettlingPlan}
                onRequestDelete={setDeletingPlan}
              />
            ))}
          </div>
        )}
      </div>

      <InstallmentFormDialog
        locale={locale}
        isOpen={isCreateOpen}
        creditCardAccounts={overview.creditCardAccounts}
        categories={overview.categories}
        onOpenChange={setIsCreateOpen}
      />

      <AlertDialog
        isOpen={settlingPlan !== null}
        isKeyboardDismissDisabled={busyPlanId !== null}
        onOpenChange={(open) => {
          if (!open && busyPlanId === null) {
            setSettlingPlan(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{t("settleDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("settleDialog.description", {
                description: settlingPlan?.description ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={busyPlanId !== null}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              isDisabled={busyPlanId !== null}
              onPress={handleConfirmSettle}
            >
              {busyPlanId !== null
                ? t("settleDialog.confirming")
                : t("settleDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isOpen={deletingPlan !== null}
        isKeyboardDismissDisabled={busyPlanId !== null}
        onOpenChange={(open) => {
          if (!open && busyPlanId === null) {
            setDeletingPlan(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{t("deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDialog.description", {
                description: deletingPlan?.description ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={busyPlanId !== null}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={busyPlanId !== null}
              onPress={handleConfirmDelete}
            >
              {busyPlanId !== null
                ? t("deleteDialog.confirming")
                : t("deleteDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
