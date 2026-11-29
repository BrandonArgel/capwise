"use client";

import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  BanknoteIcon,
  CreditCardIcon,
  LandmarkIcon,
  PlusIcon,
  Trash2Icon,
  WalletIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { AccountCard } from "@/features/accounts/components/account-card";
import {
  AccountFormDialog,
  type CurrencySelectOption,
} from "@/features/accounts/components/account-form-dialog";
import type {
  AccountDto,
  AccountType,
  CurrencyAccountSummary,
} from "@/features/accounts/schemas/account-schema";
import {
  archiveAccountAction,
  deleteAccountAction,
  unarchiveAccountAction,
} from "@/features/accounts/server/actions";
import { formatAccountingDate } from "@/features/budget-periods/utils/budget-math";
import { TransferFormDialog } from "@/features/transactions/components/transfer-form-dialog";
import type { RecentTransferDto } from "@/features/transactions/schemas/transfer-schema";
import { deleteTransferAction } from "@/features/transactions/server/actions";
import {
  type CurrencyCode,
  formatMinorUnitsAsCurrency,
} from "@/shared/i18n/currencies";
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

interface AccountsOverviewProps {
  locale: Locale;
  baseCurrency: CurrencyCode;
  currencyOptions: CurrencySelectOption[];
  accounts: AccountDto[];
  summariesByCurrency: CurrencyAccountSummary[];
  recentTransfers: RecentTransferDto[];
}

export function AccountsOverview({
  locale,
  baseCurrency,
  currencyOptions,
  accounts,
  summariesByCurrency,
  recentTransfers,
}: AccountsOverviewProps) {
  const t = useTranslations("features.accounts");
  const tTransfers = useTranslations("features.transactions.transfers");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [showArchived, setShowArchived] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [initialType, setInitialType] = useState<AccountType>("debit");
  const [editingAccount, setEditingAccount] = useState<AccountDto | null>(null);
  const [archivingAccount, setArchivingAccount] = useState<AccountDto | null>(
    null,
  );
  const [isArchiving, setIsArchiving] = useState(false);
  const [restoringAccountId, setRestoringAccountId] = useState<string | null>(
    null,
  );
  const [deletingAccount, setDeletingAccount] = useState<AccountDto | null>(
    null,
  );
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const [isTransferDialogOpen, setIsTransferDialogOpen] = useState(false);
  const [transferSourceAccountId, setTransferSourceAccountId] = useState<
    string | null
  >(null);
  const [transferTargetAccountId, setTransferTargetAccountId] = useState<
    string | null
  >(null);
  const [lockTransferDestination, setLockTransferDestination] = useState(false);
  const [deletingTransfer, setDeletingTransfer] =
    useState<RecentTransferDto | null>(null);
  const [isDeletingTransfer, setIsDeletingTransfer] = useState(false);

  const archivedCount = accounts.filter((account) => account.isArchived).length;
  const activeAccounts = accounts.filter((account) => !account.isArchived);
  const visibleAccounts = showArchived ? accounts : activeAccounts;

  const activeCount = activeAccounts.length;
  const hasTransferPair =
    activeCount >= 2 &&
    activeAccounts.some(
      (source) =>
        (source.type === "cash" || source.type === "debit") &&
        activeAccounts.some((dest) => dest.id !== source.id),
    );

  const displaySummaries: CurrencyAccountSummary[] =
    summariesByCurrency.length > 0
      ? summariesByCurrency
      : [
          {
            currencyCode: baseCurrency,
            liquidBalanceMinorUnits: 0,
            creditDebtMinorUnits: 0,
            totalCreditLimitMinorUnits: 0,
            availableCreditMinorUnits: 0,
            activeAccountCount: 0,
          },
        ];

  function openCreateDialog(type: AccountType = "debit") {
    setEditingAccount(null);
    setInitialType(type);
    setIsDialogOpen(true);
  }

  function openEditDialog(account: AccountDto) {
    setEditingAccount(account);
    setInitialType(account.type);
    setIsDialogOpen(true);
  }

  function openTransferDialog() {
    setTransferSourceAccountId(null);
    setTransferTargetAccountId(null);
    setLockTransferDestination(false);
    setIsTransferDialogOpen(true);
  }

  function openTransferFromCardDialog(account: AccountDto) {
    setTransferSourceAccountId(account.id);
    setTransferTargetAccountId(null);
    setLockTransferDestination(false);
    setIsTransferDialogOpen(true);
  }

  function openPayCardDialog(card: AccountDto) {
    setTransferSourceAccountId(null);
    setTransferTargetAccountId(card.id);
    setLockTransferDestination(true);
    setIsTransferDialogOpen(true);
  }

  async function handleRestoreAccount(account: AccountDto) {
    if (restoringAccountId) {
      return;
    }

    setRestoringAccountId(account.id);
    try {
      const result = await unarchiveAccountAction(account.id);
      if (!result.ok) {
        toast.error(
          result.errorCode === "UNAUTHORIZED"
            ? tCommon("errors.unauthorized")
            : t("errors.restore_failed"),
        );
        return;
      }

      toast.success(t("toast.restoredTitle"), {
        description: t("toast.restoredDescription", {
          name: result.data.name,
        }),
      });
      router.refresh();
    } catch {
      toast.error(t("errors.restore_failed"));
    } finally {
      setRestoringAccountId(null);
    }
  }

  async function handleConfirmDeleteAccount() {
    if (!deletingAccount || isDeletingAccount) {
      return;
    }

    setIsDeletingAccount(true);
    try {
      const result = await deleteAccountAction(deletingAccount.id);
      if (!result.ok) {
        if (result.errorCode === "UNAUTHORIZED") {
          toast.error(tCommon("errors.unauthorized"));
        } else if (result.errorCode === "ACCOUNT_HAS_HISTORY") {
          toast.error(t("errors.account_has_history"));
        } else {
          toast.error(t("errors.delete_failed"));
        }
        return;
      }

      toast.success(t("toast.deletedTitle"), {
        description: t("toast.deletedDescription", {
          name: result.data.name,
        }),
      });
      setDeletingAccount(null);
      router.refresh();
    } catch {
      toast.error(t("errors.delete_failed"));
    } finally {
      setIsDeletingAccount(false);
    }
  }

  async function handleConfirmDeleteTransfer() {
    if (!deletingTransfer || isDeletingTransfer) {
      return;
    }

    setIsDeletingTransfer(true);
    try {
      const result = await deleteTransferAction(deletingTransfer.id);
      if (!result.ok) {
        if (result.errorCode === "UNAUTHORIZED") {
          toast.error(tCommon("errors.unauthorized"));
        } else if (result.errorCode === "REVERSAL_INSUFFICIENT_FUNDS") {
          toast.error(tTransfers("errors.REVERSAL_INSUFFICIENT_FUNDS"));
        } else if (result.errorCode === "REVERSAL_CREDIT_LIMIT_EXCEEDED") {
          toast.error(tTransfers("errors.REVERSAL_CREDIT_LIMIT_EXCEEDED"));
        } else if (result.errorCode === "CONFLICT") {
          toast.error(tTransfers("errors.CONFLICT"));
        } else {
          toast.error(tTransfers("errors.delete_failed"));
        }
        return;
      }

      const sentFormatted = formatMinorUnitsAsCurrency(
        deletingTransfer.amountMinorUnits,
        deletingTransfer.currencyCode,
        locale,
      );
      const deletedAmountDisplay =
        deletingTransfer.destinationAmountMinorUnits !== null &&
        deletingTransfer.destinationCurrencyCode !==
          deletingTransfer.currencyCode
          ? `${sentFormatted} → ${formatMinorUnitsAsCurrency(
              deletingTransfer.destinationAmountMinorUnits,
              deletingTransfer.destinationCurrencyCode,
              locale,
            )}`
          : sentFormatted;

      toast.success(tTransfers("toast.deletedTitle"), {
        description: tTransfers("toast.deletedDescription", {
          amount: deletedAmountDisplay,
        }),
      });
      setDeletingTransfer(null);
      router.refresh();
    } catch {
      toast.error(tTransfers("errors.delete_failed"));
    } finally {
      setIsDeletingTransfer(false);
    }
  }

  async function handleConfirmArchive() {
    if (!archivingAccount || isArchiving) {
      return;
    }

    setIsArchiving(true);
    try {
      const result = await archiveAccountAction(archivingAccount.id);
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
          name: result.data.name,
        }),
      });
      setArchivingAccount(null);
      router.refresh();
    } catch {
      toast.error(t("errors.archive_failed"));
    } finally {
      setIsArchiving(false);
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
          {archivedCount > 0 ? (
            <div className="flex items-center gap-2">
              <Switch
                aria-label={t("header.showArchived", { count: archivedCount })}
                isSelected={showArchived}
                onChange={setShowArchived}
                size="sm"
              />
              <span className="text-sm text-muted-foreground select-none">
                {t("header.showArchived", { count: archivedCount })}
              </span>
            </div>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="gap-2"
            isDisabled={!hasTransferPair}
            onPress={openTransferDialog}
          >
            <ArrowLeftRightIcon className="size-4" aria-hidden="true" />
            <span>{t("actions.transfer")}</span>
          </Button>

          <Button
            type="button"
            size="lg"
            className="gap-2"
            onPress={() => openCreateDialog("debit")}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            <span>{t("actions.addAccount")}</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="gap-3 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t("summary.liquidBalance")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5 text-start">
            {displaySummaries.map((summary) => (
              <div
                key={`liquid-${summary.currencyCode}`}
                className="flex items-baseline justify-between gap-2"
              >
                <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatMinorUnitsAsCurrency(
                    summary.liquidBalanceMinorUnits,
                    summary.currencyCode,
                    locale,
                  )}
                </span>
                {displaySummaries.length > 1 ? (
                  <span className="text-xs font-medium text-muted-foreground">
                    {summary.currencyCode}
                  </span>
                ) : null}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              {t("summary.liquidHint")}
            </p>
          </CardContent>
        </Card>

        <Card className="gap-3 py-5">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t("summary.creditDebt")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5 text-start">
            {displaySummaries.map((summary) => (
              <div
                key={`credit-${summary.currencyCode}`}
                className="flex items-baseline justify-between gap-2"
              >
                <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatMinorUnitsAsCurrency(
                    summary.creditDebtMinorUnits,
                    summary.currencyCode,
                    locale,
                  )}
                </span>
                {displaySummaries.length > 1 ? (
                  <span className="text-xs font-medium text-muted-foreground">
                    {summary.currencyCode}
                  </span>
                ) : null}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              {t("summary.creditHint")}
            </p>
          </CardContent>
        </Card>
      </div>

      {visibleAccounts.length === 0 ? (
        <Empty className="border border-dashed border-border bg-card/50 py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <WalletIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {activeCount === 0 && archivedCount > 0
                ? t("empty.onlyArchivedTitle")
                : t("empty.title")}
            </EmptyTitle>
            <EmptyDescription>
              {activeCount === 0 && archivedCount > 0
                ? t("empty.onlyArchivedDescription")
                : t("empty.description")}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="max-w-md">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="gap-2"
                onPress={() => openCreateDialog("cash")}
              >
                <BanknoteIcon className="size-4" aria-hidden="true" />
                <span>{t("empty.addCash")}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="gap-2"
                onPress={() => openCreateDialog("debit")}
              >
                <LandmarkIcon className="size-4" aria-hidden="true" />
                <span>{t("empty.addDebit")}</span>
              </Button>
              <Button
                type="button"
                size="lg"
                className="gap-2"
                onPress={() => openCreateDialog("credit_card")}
              >
                <CreditCardIcon className="size-4" aria-hidden="true" />
                <span>{t("empty.addCreditCard")}</span>
              </Button>
            </div>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleAccounts.map((account) => {
            const canTransferFromCard =
              !account.isArchived &&
              (account.type === "cash" || account.type === "debit") &&
              activeAccounts.some((candidate) => candidate.id !== account.id);

            return (
              <AccountCard
                key={account.id}
                account={account}
                locale={locale}
                canTransfer={canTransferFromCard}
                isRestoring={restoringAccountId === account.id}
                onEdit={openEditDialog}
                onArchive={setArchivingAccount}
                onPayCard={openPayCardDialog}
                onTransfer={openTransferFromCardDialog}
                onRestore={handleRestoreAccount}
                onDelete={setDeletingAccount}
              />
            );
          })}
        </div>
      )}

      <Card className="gap-4">
        <CardHeader className="flex flex-row items-center justify-between gap-3 text-start">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-lg">
              {tTransfers("recent.title")}
            </CardTitle>
            <CardDescription>
              {tTransfers("recent.description")}
            </CardDescription>
          </div>
          {recentTransfers.length > 0 ? (
            <Badge variant="secondary" className="shrink-0 tabular-nums">
              {recentTransfers.length}
            </Badge>
          ) : null}
        </CardHeader>

        <CardContent>
          {recentTransfers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center">
              <p className="text-sm font-medium text-foreground">
                {tTransfers("recent.emptyTitle")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {tTransfers("recent.emptyDescription")}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
              {recentTransfers.map((transfer) => {
                const isCrossCurrency =
                  transfer.destinationAmountMinorUnits !== null &&
                  transfer.destinationCurrencyCode !== transfer.currencyCode;

                return (
                  <li
                    key={transfer.id}
                    className="flex flex-col gap-2 px-4 py-3 text-start sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
                        <span className="truncate">
                          {transfer.fromAccountName}
                        </span>
                        <ArrowRightIcon
                          className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {transfer.toAccountName}
                        </span>
                        {transfer.toAccountType === "credit_card" ? (
                          <Badge variant="outline" className="text-[11px]">
                            {tTransfers("recent.cardPaymentBadge")}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>
                          {formatAccountingDate(transfer.occurredOn, locale)}
                        </span>
                        {transfer.description ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {transfer.description}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                      {isCrossCurrency &&
                      transfer.destinationAmountMinorUnits !== null ? (
                        <span className="inline-flex flex-wrap items-center gap-1.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                          <span>
                            {transfer.currencyCode}{" "}
                            {formatMinorUnitsAsCurrency(
                              transfer.amountMinorUnits,
                              transfer.currencyCode,
                              locale,
                            )}
                          </span>
                          <ArrowRightIcon
                            className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180"
                            aria-hidden="true"
                          />
                          <span>
                            {transfer.destinationCurrencyCode}{" "}
                            {formatMinorUnitsAsCurrency(
                              transfer.destinationAmountMinorUnits,
                              transfer.destinationCurrencyCode,
                              locale,
                            )}
                          </span>
                        </span>
                      ) : (
                        <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                          {formatMinorUnitsAsCurrency(
                            transfer.amountMinorUnits,
                            transfer.currencyCode,
                            locale,
                          )}
                        </span>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={tTransfers("recent.deleteAriaLabel", {
                          from: transfer.fromAccountName,
                          to: transfer.toAccountName,
                        })}
                        className="text-muted-foreground hover:text-destructive"
                        onPress={() => setDeletingTransfer(transfer)}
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

      <TransferFormDialog
        locale={locale}
        isOpen={isTransferDialogOpen}
        accounts={accounts}
        defaultFromAccountId={transferSourceAccountId}
        defaultToAccountId={transferTargetAccountId}
        lockDestination={lockTransferDestination}
        onOpenChange={setIsTransferDialogOpen}
      />

      <AccountFormDialog
        locale={locale}
        baseCurrency={baseCurrency}
        currencyOptions={currencyOptions}
        isOpen={isDialogOpen}
        initialType={initialType}
        editingAccount={editingAccount}
        onOpenChange={setIsDialogOpen}
      />

      <AlertDialog
        isOpen={archivingAccount !== null}
        isKeyboardDismissDisabled={isArchiving}
        onOpenChange={(open) => {
          if (!open && !isArchiving) {
            setArchivingAccount(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{t("archiveDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("archiveDialog.description", {
                name: archivingAccount?.name ?? "",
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
        isOpen={deletingAccount !== null}
        isKeyboardDismissDisabled={isDeletingAccount}
        onOpenChange={(open) => {
          if (!open && !isDeletingAccount) {
            setDeletingAccount(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{t("deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDialog.description", {
                name: deletingAccount?.name ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDeletingAccount}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isDeletingAccount}
              onPress={handleConfirmDeleteAccount}
            >
              {isDeletingAccount
                ? t("deleteDialog.confirming")
                : t("deleteDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        isOpen={deletingTransfer !== null}
        isKeyboardDismissDisabled={isDeletingTransfer}
        onOpenChange={(open) => {
          if (!open && !isDeletingTransfer) {
            setDeletingTransfer(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>
              {tTransfers("deleteDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tTransfers("deleteDialog.description", {
                from: deletingTransfer?.fromAccountName ?? "",
                to: deletingTransfer?.toAccountName ?? "",
                amount: deletingTransfer
                  ? formatMinorUnitsAsCurrency(
                      deletingTransfer.amountMinorUnits,
                      deletingTransfer.currencyCode,
                      locale,
                    )
                  : "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isDeletingTransfer}>
              {tCommon("actions.cancel")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              isDisabled={isDeletingTransfer}
              onPress={handleConfirmDeleteTransfer}
            >
              {isDeletingTransfer
                ? tTransfers("deleteDialog.confirming")
                : tTransfers("deleteDialog.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
