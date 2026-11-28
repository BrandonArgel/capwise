"use client";

import {
  ArchiveIcon,
  ArrowDownLeftIcon,
  CalendarIcon,
  MoreVerticalIcon,
  PencilIcon,
  PiggyBankIcon,
  PlusIcon,
  RotateCcwIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { formatAccountingDate } from "@/features/budget-periods/utils/budget-math";
import type { SinkingFundDto } from "@/features/sinking-funds/schemas/sinking-fund-schema";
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

interface SinkingFundCardProps {
  fund: SinkingFundDto;
  locale: Locale;
  isRestoring?: boolean;
  onContribute: (fund: SinkingFundDto) => void;
  onWithdraw: (fund: SinkingFundDto) => void;
  onEdit: (fund: SinkingFundDto) => void;
  onArchive: (fund: SinkingFundDto) => void;
  onRestore: (fund: SinkingFundDto) => void;
  onDelete: (fund: SinkingFundDto) => void;
}

export function SinkingFundCard({
  fund,
  locale,
  isRestoring = false,
  onContribute,
  onWithdraw,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
}: SinkingFundCardProps) {
  const t = useTranslations("features.sinkingFunds");
  const accentColorValue = fund.color ? ACCENT_COLORS_VALUES[fund.color] : null;
  const isCompleted =
    fund.currentAmountMinorUnits >= fund.targetAmountMinorUnits;

  return (
    <Card
      className={cn(
        "relative flex h-full flex-col gap-4 overflow-hidden transition-colors",
        fund.isArchived && "border-dashed opacity-85",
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
              <PiggyBankIcon className="size-3" aria-hidden="true" />
              <span>
                {fund.isArchived
                  ? t("status.archived")
                  : isCompleted
                    ? t("status.completed")
                    : t("status.active")}
              </span>
            </Badge>
            <Badge variant="outline">{fund.currencyCode}</Badge>
            {fund.categoryName ? (
              <Badge variant="outline" className="gap-1">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor:
                      fund.categoryColor ?? "var(--color-muted-foreground)",
                  }}
                />
                <TagIcon className="size-3" aria-hidden="true" />
                <span className="max-w-28 truncate">{fund.categoryName}</span>
              </Badge>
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
              {fund.name}
            </CardTitle>
          </div>
        </div>

        {!fund.isArchived ? (
          <DropdownMenuTrigger>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("actions.menuLabel", { name: fund.name })}
            >
              <MoreVerticalIcon className="size-4" aria-hidden="true" />
            </Button>
            <DropdownMenu placement="bottom end">
              <DropdownMenuItem onAction={() => onEdit(fund)}>
                <PencilIcon aria-hidden="true" />
                <span>{t("actions.edit")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onAction={() => onArchive(fund)}>
                <ArchiveIcon aria-hidden="true" />
                <span>{t("actions.archive")}</span>
              </DropdownMenuItem>
              {fund.canDelete ? (
                <DropdownMenuItem
                  variant="destructive"
                  onAction={() => onDelete(fund)}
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
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t("card.savedLabel")}
            </span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {t("card.goalLabel", {
                target: formatMinorUnitsAsCurrency(
                  fund.targetAmountMinorUnits,
                  fund.currencyCode,
                  locale,
                ),
              })}
            </span>
          </div>
          <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {formatMinorUnitsAsCurrency(
              fund.currentAmountMinorUnits,
              fund.currencyCode,
              locale,
            )}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-muted-foreground">
              {fund.isOverfunded
                ? t("card.overfundedBy", {
                    amount: formatMinorUnitsAsCurrency(
                      fund.overfundedMinorUnits,
                      fund.currencyCode,
                      locale,
                    ),
                  })
                : t("card.remainingLabel", {
                    amount: formatMinorUnitsAsCurrency(
                      fund.remainingAmountMinorUnits,
                      fund.currencyCode,
                      locale,
                    ),
                  })}
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {fund.progressPercent}%
            </span>
          </div>
          <Progress
            value={fund.clampedProgressPercent}
            minValue={0}
            maxValue={100}
            aria-label={t("card.progressAriaLabel", { name: fund.name })}
            className={cn(
              "gap-0",
              isCompleted &&
                "[&_[data-slot=progress-indicator]]:bg-emerald-500",
            )}
          />
        </div>

        {fund.targetDate ||
        fund.suggestedMonthlyContributionMinorUnits !== null ? (
          <div className="flex flex-col gap-1 rounded-xl border border-border/70 bg-muted/25 p-3 text-xs">
            {fund.targetDate ? (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CalendarIcon className="size-3.5" aria-hidden="true" />
                  <span>{t("card.targetDateLabel")}</span>
                </span>
                <span className="font-medium text-foreground">
                  {formatAccountingDate(fund.targetDate, locale)}
                </span>
              </div>
            ) : null}

            {fund.suggestedMonthlyContributionMinorUnits !== null ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t("card.suggestedMonthly")}
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatMinorUnitsAsCurrency(
                    fund.suggestedMonthlyContributionMinorUnits,
                    fund.currencyCode,
                    locale,
                  )}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
        {fund.isArchived ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 px-2.5 text-xs"
              isDisabled={isRestoring}
              onPress={() => onRestore(fund)}
            >
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
              <span>
                {isRestoring ? t("actions.restoring") : t("actions.restore")}
              </span>
            </Button>

            {fund.canDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="ms-auto h-7 gap-1.5 px-2.5 text-xs"
                isDisabled={isRestoring}
                onPress={() => onDelete(fund)}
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
        ) : (
          <div className="flex w-full items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="h-8 flex-1 gap-1.5 text-xs"
              onPress={() => onContribute(fund)}
            >
              <PlusIcon className="size-3.5" aria-hidden="true" />
              <span>{t("actions.contribute")}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 flex-1 gap-1.5 text-xs"
              isDisabled={fund.currentAmountMinorUnits <= 0}
              onPress={() => onWithdraw(fund)}
            >
              <ArrowDownLeftIcon className="size-3.5" aria-hidden="true" />
              <span>{t("actions.withdraw")}</span>
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
