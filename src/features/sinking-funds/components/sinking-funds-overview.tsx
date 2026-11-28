"use client";

import { PiggyBankIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { formatAccountingDate } from "@/features/budget-periods/utils/budget-math";
import { SinkingFundCard } from "@/features/sinking-funds/components/sinking-fund-card";
import { SinkingFundEntryDialog } from "@/features/sinking-funds/components/sinking-fund-entry-dialog";
import { SinkingFundFormDialog } from "@/features/sinking-funds/components/sinking-fund-form-dialog";
import type {
  SinkingFundDto,
  SinkingFundEntryDto,
  SinkingFundEntryType,
  SinkingFundsOverviewDto,
} from "@/features/sinking-funds/schemas/sinking-fund-schema";
import {
  archiveSinkingFundAction,
  deleteSinkingFundAction,
  deleteSinkingFundEntryAction,
  unarchiveSinkingFundAction,
} from "@/features/sinking-funds/server/actions";
import { formatMinorUnitsAsCurrency } from "@/shared/i18n/currencies";
import type { Locale } from "@/shared/i18n/routing";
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
import { Switch } from "@/shared/ui/switch";

interface SinkingFundsOverviewProps {
  locale: Locale;
  overview: SinkingFundsOverviewDto;
}

export function SinkingFundsOverview({
  locale,
  overview,
}: SinkingFundsOverviewProps) {
  const t = useTranslations("features.sinkingFunds");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [showArchived, setShowArchived] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFund, setEditingFund] = useState<SinkingFundDto | null>(null);

  const [entryFund, setEntryFund] = useState<SinkingFundDto | null>(null);
  const [entryType, setEntryType] =
    useState<SinkingFundEntryType>("contribution");

  const [archivingFund, setArchivingFund] = useState<SinkingFundDto | null>(
    null,
  );
  const [isArchiving, setIsArchiving] = useState(false);

  const [restoringFundId, setRestoringFundId] = useState<string | null>(null);

  const [deletingFund, setDeletingFund] = useState<SinkingFundDto | null>(null);
  const [isDeletingFund, setIsDeletingFund] = useState(false);

  const [deletingEntry, setDeletingEntry] =
    useState<SinkingFundEntryDto | null>(null);
  const [isDeletingEntry, setIsDeletingEntry] = useState(false);

  const visibleFunds = showArchived
    ? overview.funds
    : overview.funds.filter((fund) => !fund.isArchived);

  function openCreateDialog() {
    setEditingFund(null);
    setIsFormOpen(true);
  }

  function openEditDialog(fund: SinkingFundDto) {
    setEditingFund(fund);
    setIsFormOpen(true);
  }

  function openEntryDialog(fund: SinkingFundDto, type: SinkingFundEntryType) {
    setEntryFund(fund);
    setEntryType(type);
  }

  async function handleConfirmArchive() {
    if (!archivingFund || isArchiving) {
      return;
    }

    setIsArchiving(true);
    try {
      const result = await archiveSinkingFundAction(archivingFund.id);
      if (!result.ok) {
        toast.error(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.archive_failed"),
        );
        return;
      }

      toast.success(t("toast.archivedTitle"), {
        description: t("toast.archivedDescription", {
          name: archivingFund.name,
        }),
      });
      setArchivingFund(null);
      router.refresh();
    } catch {
      toast.error(t("errors.archive_failed"));
    } finally {
      setIsArchiving(false);
    }
  }

  async function handleRestoreFund(fund: SinkingFundDto) {
    if (restoringFundId) {
      return;
    }

    setRestoringFundId(fund.id);
    try {
      const result = await unarchiveSinkingFundAction(fund.id);
      if (!result.ok) {
        toast.error(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.restore_failed"),
        );
        return;
      }

      toast.success(t("toast.restoredTitle"), {
        description: t("toast.restoredDescription", { name: fund.name }),
      });
      router.refresh();
    } catch {
      toast.error(t("errors.restore_failed"));
    } finally {
      setRestoringFundId(null);
    }
  }

  async function handleConfirmDeleteFund() {
    if (!deletingFund || isDeletingFund) {
      return;
    }

    setIsDeletingFund(true);
    try {
      const result = await deleteSinkingFundAction(deletingFund.id);
      if (!result.ok) {
        if (result.errorCode === "UNAUTHORIZED") {
          toast.error(tCommon("errors.unauthorized"));
        } else if (result.errorCode === "FUND_HAS_HISTORY") {
          toast.error(t("errors.FUND_HAS_HISTORY"));
        } else {
          toast.error(t("errors.delete_failed"));
        }
        return;
      }

      toast.success(t("toast.deletedTitle"), {
        description: t("toast.deletedDescription", { name: deletingFund.name }),
      });
      setDeletingFund(null);
      router.refresh();
    } catch {
      toast.error(t("errors.delete_failed"));
    } finally {
      setIsDeletingFund(false);
    }
  }

  async function handleConfirmDeleteEntry() {
    if (!deletingEntry || isDeletingEntry) {
      return;
    }

    setIsDeletingEntry(true);
    try {
      const result = await deleteSinkingFundEntryAction(deletingEntry.id);
      if (!result.ok) {
        if (result.errorCode === "UNAUTHORIZED") {
          toast.error(tCommon("errors.unauthorized"));
        } else if (result.errorCode === "INSUFFICIENT_FUND_BALANCE") {
          toast.error(t("errors.INSUFFICIENT_FUND_BALANCE"));
        } else if (result.errorCode === "CONFLICT") {
          toast.error(t("errors.CONFLICT"));
        } else {
          toast.error(t("errors.delete_entry_failed"));
        }
        return;
      }

      toast.success(t("toast.entryDeletedTitle"), {
        description: t("toast.entryDeletedDescription", {
          amount: formatMinorUnitsAsCurrency(
            deletingEntry.amountMinorUnits,
            deletingEntry.currencyCode,
            locale,
          ),
          name: deletingEntry.sinkingFundName,
        }),
      });
      setDeletingEntry(null);
      router.refresh();
    } catch {
      toast.error(t("errors.delete_entry_failed"));
    } finally {
      setIsDeletingEntry(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1 text-start">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {t("header.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("header.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {overview.archivedFundsCount > 0 ? (
            <div className="flex items-center gap-2">
              <Switch
                aria-label={t("header.showArchived", {
                  count: overview.archivedFundsCount,
                })}
                isSelected={showArchived}
                onChange={setShowArchived}
                size="sm"
              />
              <span className="text-sm text-muted-foreground select-none">
                {t("header.showArchived", {
                  count: overview.archivedFundsCount,
                })}
              </span>
            </div>
          ) : null}

          <Button
            type="button"
            size="lg"
            className="gap-2"
            onPress={openCreateDialog}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            <span>{t("actions.addFund")}</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="gap-2 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t("kpis.totalSaved")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-start">
            <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                overview.totalSavedMinorUnits,
                overview.primaryCurrencyCode,
                locale,
              )}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-2 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t("kpis.combinedGoal")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-baseline justify-between gap-2 text-start">
            <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                overview.totalTargetMinorUnits,
                overview.primaryCurrencyCode,
                locale,
              )}
            </p>
            <Badge variant="secondary" className="tabular-nums">
              {overview.overallProgressPercent}%
            </Badge>
          </CardContent>
        </Card>

        <Card className="gap-2 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t("kpis.suggestedMonthly")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-start">
            <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatMinorUnitsAsCurrency(
                overview.totalSuggestedMonthlyMinorUnits,
                overview.primaryCurrencyCode,
                locale,
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {visibleFunds.length === 0 ? (
        <Empty className="border border-dashed border-border bg-card/50 py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PiggyBankIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {overview.activeFundsCount === 0 &&
              overview.archivedFundsCount > 0
                ? t("empty.onlyArchivedTitle")
                : t("empty.title")}
            </EmptyTitle>
            <EmptyDescription>
              {overview.activeFundsCount === 0 &&
              overview.archivedFundsCount > 0
                ? t("empty.onlyArchivedDescription")
                : t("empty.description")}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              size="lg"
              className="gap-2"
              onPress={openCreateDialog}
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              <span>{t("actions.addFund")}</span>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleFunds.map((fund) => (
            <SinkingFundCard
              key={fund.id}
              fund={fund}
              locale={locale}
              isRestoring={restoringFundId === fund.id}
              onContribute={(target) => openEntryDialog(target, "contribution")}
              onWithdraw={(target) => openEntryDialog(target, "withdrawal")}
              onEdit={openEditDialog}
              onArchive={setArchivingFund}
              onRestore={handleRestoreFund}
              onDelete={setDeletingFund}
            />
          ))}
        </div>
      )}

      <Card className="gap-4">
        <CardHeader className="flex flex-row items-center justify-between gap-3 text-start">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-lg">{t("recent.title")}</CardTitle>
            <CardDescription>{t("recent.description")}</CardDescription>
          </div>
          {overview.recentEntries.length > 0 ? (
            <Badge variant="secondary" className="shrink-0 tabular-nums">
              {overview.recentEntries.length}
            </Badge>
          ) : null}
        </CardHeader>

        <CardContent>
          {overview.recentEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center">
              <p className="text-sm font-medium text-foreground">
                {t("recent.emptyTitle")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("recent.emptyDescription")}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
              {overview.recentEntries.map((entry) => {
                const isContribution = entry.type === "contribution";
                return (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-start"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                        <span className="truncate">
                          {entry.sinkingFundName}
                        </span>
                        <Badge
                          variant={isContribution ? "secondary" : "outline"}
                          className="text-[11px]"
                        >
                          {isContribution
                            ? t("recent.typeContribution")
                            : t("recent.typeWithdrawal")}
                        </Badge>
                        {entry.accountName ? (
                          <Badge variant="outline" className="text-[11px]">
                            {entry.accountName}
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>
                          {formatAccountingDate(entry.occurredOn, locale)}
                        </span>
                        {entry.note ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{entry.note}</span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={
                          isContribution
                            ? "font-mono text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400"
                            : "font-mono text-sm font-semibold text-red-600 tabular-nums dark:text-red-400"
                        }
                      >
                        {isContribution ? "+" : "-"}
                        {formatMinorUnitsAsCurrency(
                          entry.amountMinorUnits,
                          entry.currencyCode,
                          locale,
                        )}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("recent.deleteAriaLabel", {
                          name: entry.sinkingFundName,
                        })}
                        className="text-muted-foreground hover:text-destructive"
                        onPress={() => setDeletingEntry(entry)}
                      >
                        <Trash2Icon className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <SinkingFundFormDialog
        locale={locale}
        currencyCode={overview.primaryCurrencyCode}
        isOpen={isFormOpen}
        editingFund={editingFund}
        categories={overview.categories}
        onOpenChange={setIsFormOpen}
      />

      <SinkingFundEntryDialog
        locale={locale}
        isOpen={entryFund !== null}
        fund={entryFund}
        entryType={entryType}
        liquidAccounts={overview.liquidAccounts}
        onOpenChange={(open) => {
          if (!open) {
            setEntryFund(null);
          }
        }}
      />

      <AlertDialog
        isOpen={archivingFund !== null}
        isKeyboardDismissDisabled={isArchiving}
        onOpenChange={(open) => {
          if (!open && !isArchiving) {
            setArchivingFund(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{t("archiveDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("archiveDialog.description", {
                name: archivingFund?.name ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isArchiving}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isArchiving}
              onPress={handleConfirmArchive}
            >
              {isArchiving
                ? t("archiveDialog.confirming")
                : t("archiveDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isOpen={deletingFund !== null}
        isKeyboardDismissDisabled={isDeletingFund}
        onOpenChange={(open) => {
          if (!open && !isDeletingFund) {
            setDeletingFund(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{t("deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDialog.description", {
                name: deletingFund?.name ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDeletingFund}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isDeletingFund}
              onPress={handleConfirmDeleteFund}
            >
              {isDeletingFund
                ? t("deleteDialog.confirming")
                : t("deleteDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isOpen={deletingEntry !== null}
        isKeyboardDismissDisabled={isDeletingEntry}
        onOpenChange={(open) => {
          if (!open && !isDeletingEntry) {
            setDeletingEntry(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{t("deleteEntryDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteEntryDialog.description", {
                name: deletingEntry?.sinkingFundName ?? "",
                amount: deletingEntry
                  ? formatMinorUnitsAsCurrency(
                      deletingEntry.amountMinorUnits,
                      deletingEntry.currencyCode,
                      locale,
                    )
                  : "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDeletingEntry}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isDeletingEntry}
              onPress={handleConfirmDeleteEntry}
            >
              {isDeletingEntry
                ? t("deleteEntryDialog.confirming")
                : t("deleteEntryDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
