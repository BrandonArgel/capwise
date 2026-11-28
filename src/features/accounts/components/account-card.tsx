"use client";

import {
  ArchiveIcon,
  ArrowLeftRightIcon,
  BanknoteIcon,
  CreditCardIcon,
  LandmarkIcon,
  MoreVerticalIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type {
  AccountDto,
  AccountType,
} from "@/features/accounts/schemas/account-schema";
import { ACCENT_COLORS_VALUES } from "@/shared/config/colors";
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
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Progress } from "@/shared/ui/progress";

interface AccountCardProps {
  account: AccountDto;
  locale: Locale;
  canTransfer?: boolean;
  isRestoring?: boolean;
  onEdit: (account: AccountDto) => void;
  onArchive: (account: AccountDto) => void;
  onPayCard?: (account: AccountDto) => void;
  onTransfer?: (account: AccountDto) => void;
  onRestore?: (account: AccountDto) => void;
  onDelete?: (account: AccountDto) => void;
}

const ACCOUNT_TYPE_ICON: Record<AccountType, typeof BanknoteIcon> = {
  cash: BanknoteIcon,
  debit: LandmarkIcon,
  credit_card: CreditCardIcon,
};

export function AccountCard({
  account,
  locale,
  canTransfer = false,
  isRestoring = false,
  onEdit,
  onArchive,
  onPayCard,
  onTransfer,
  onRestore,
  onDelete,
}: AccountCardProps) {
  const t = useTranslations("features.accounts");
  const TypeIcon = ACCOUNT_TYPE_ICON[account.type];
  const isCreditCard = account.type === "credit_card";
  const accentColorValue = account.color
    ? ACCENT_COLORS_VALUES[account.color]
    : null;

  const formattedPrimaryAmount = formatMinorUnitsAsCurrency(
    isCreditCard ? account.debtMinorUnits : account.currentBalanceMinorUnits,
    account.currencyCode,
    locale,
  );

  const utilization = account.clampedUtilizationPercent ?? 0;

  return (
    <Card
      className={cn(
        "relative flex h-full flex-col gap-4 overflow-hidden transition-colors",
        account.isArchived && "border-dashed opacity-85",
      )}
    >
      {accentColorValue ? (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1"
          style={{ backgroundColor: accentColorValue }}
        />
      ) : null}

      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2 text-start">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="gap-1">
              <TypeIcon className="size-3" aria-hidden="true" />
              <span>{t(`types.${account.type}`)}</span>
            </Badge>
            <Badge variant="outline">{account.currencyCode}</Badge>
            {account.isArchived ? (
              <Badge variant="outline">{t("header.archivedBadge")}</Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {accentColorValue ? (
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: accentColorValue }}
              />
            ) : null}
            <CardTitle className="truncate text-base leading-snug">
              {account.name}
            </CardTitle>
          </div>
        </div>

        {!account.isArchived ? (
          <DropdownMenuTrigger>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("actions.menuLabel", { name: account.name })}
            >
              <MoreVerticalIcon className="size-4" aria-hidden="true" />
            </Button>
            <DropdownMenu className="w-fit" placement="bottom end">
              <DropdownMenuItem onAction={() => onEdit(account)}>
                <PencilIcon aria-hidden="true" />
                <span>{t("actions.edit")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onAction={() => onArchive(account)}>
                <ArchiveIcon aria-hidden="true" />
                <span>{t("actions.archive")}</span>
              </DropdownMenuItem>
              {account.canDelete && onDelete ? (
                <DropdownMenuItem
                  variant="destructive"
                  onAction={() => onDelete(account)}
                >
                  <Trash2Icon aria-hidden="true" />
                  <span>{t("actions.deletePermanently")}</span>
                </DropdownMenuItem>
              ) : null}
            </DropdownMenu>
          </DropdownMenuTrigger>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4 text-start">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">
            {isCreditCard
              ? t("fields.currentDebt")
              : t("fields.currentBalance")}
          </span>
          <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {formattedPrimaryAmount}
          </p>
        </div>

        {isCreditCard ? (
          <div className="flex flex-col gap-3 border-t border-border/70 pt-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-muted-foreground">
                  {t("fields.utilization")}
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {account.utilizationPercent ?? 0}%
                </span>
              </div>
              <Progress
                value={utilization}
                minValue={0}
                maxValue={100}
                aria-label={t("fields.utilization")}
                className={cn(
                  "gap-0",
                  utilization >= 90 &&
                    "[&_[data-slot=progress-indicator]]:bg-destructive",
                  utilization >= 70 &&
                    utilization < 90 &&
                    "[&_[data-slot=progress-indicator]]:bg-amber-500",
                )}
              />
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">
                  {t("fields.availableCredit")}
                </dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {formatMinorUnitsAsCurrency(
                    account.availableCreditMinorUnits ?? 0,
                    account.currencyCode,
                    locale,
                  )}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">
                  {t("fields.creditLimit")}
                </dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {formatMinorUnitsAsCurrency(
                    account.creditLimitMinorUnits ?? 0,
                    account.currencyCode,
                    locale,
                  )}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
        {account.isArchived ? (
          <>
            {onRestore ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 px-2.5 text-xs"
                isDisabled={isRestoring}
                onPress={() => onRestore(account)}
              >
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                <span>
                  {isRestoring ? t("actions.restoring") : t("actions.restore")}
                </span>
              </Button>
            ) : null}

            {account.canDelete && onDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="ms-auto h-7 gap-1.5 px-2.5 text-xs"
                isDisabled={isRestoring}
                onPress={() => onDelete(account)}
              >
                <Trash2Icon className="size-3.5" aria-hidden="true" />
                <span>{t("actions.deletePermanently")}</span>
              </Button>
            ) : (
              <span className="ms-auto text-end text-[11px] text-muted-foreground">
                {t("archived.historyProtected")}
              </span>
            )}
          </>
        ) : isCreditCard ? (
          <>
            {account.closingDay !== null && account.dueDay !== null ? (
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  {t("fields.closingDayShort", { day: account.closingDay })}
                </span>
                <span>{t("fields.dueDayShort", { day: account.dueDay })}</span>
              </div>
            ) : (
              <span />
            )}

            {account.debtMinorUnits > 0 && onPayCard ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="ms-auto h-7 px-2.5 text-xs"
                onPress={() => onPayCard(account)}
              >
                {t("actions.payCard")}
              </Button>
            ) : null}
          </>
        ) : (
          <>
            <span>{t("fields.liquidReady")}</span>
            {canTransfer && onTransfer ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ms-auto h-7 gap-1.5 px-2.5 text-xs text-foreground"
                onPress={() => onTransfer(account)}
              >
                <ArrowLeftRightIcon className="size-3.5" aria-hidden="true" />
                <span>{t("actions.transfer")}</span>
              </Button>
            ) : null}
          </>
        )}
      </CardFooter>
    </Card>
  );
}
