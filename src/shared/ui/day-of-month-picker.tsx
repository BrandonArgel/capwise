"use client";

import { CalendarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { isEndOfMonthAdjustableDay } from "@/shared/lib/date";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Popover, PopoverTrigger } from "@/shared/ui/popover";

const DAYS_OF_MONTH = Array.from({ length: 31 }, (_, index) => index + 1);

interface DayOfMonthPickerProps {
  value: number | null;
  onChange: (nextDay: number | null) => void;
  allowEmpty?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  isDisabled?: boolean;
  isInvalid?: boolean;
  showShortMonthNote?: boolean;
  className?: string;
}

export function DayOfMonthPicker({
  value,
  onChange,
  allowEmpty = false,
  placeholder,
  ariaLabel,
  isDisabled = false,
  isInvalid = false,
  showShortMonthNote = true,
  className,
}: DayOfMonthPickerProps) {
  const t = useTranslations("common.dayOfMonthPicker");
  const [isOpen, setIsOpen] = useState(false);
  const dayButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const displayLabel =
    value === 31
      ? t("lastDayValue")
      : value !== null
        ? t("dayLabel", { day: value })
        : (placeholder ?? t("placeholder"));

  function selectDay(nextDay: number | null) {
    onChange(nextDay);
    setIsOpen(false);
  }

  function handleDayKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    day: number,
  ) {
    const isRtl =
      getComputedStyle(event.currentTarget).direction === "rtl" ||
      document.dir === "rtl";

    let targetDay: number | null = null;
    switch (event.key) {
      case "ArrowRight":
        targetDay = isRtl ? day - 1 : day + 1;
        break;
      case "ArrowLeft":
        targetDay = isRtl ? day + 1 : day - 1;
        break;
      case "ArrowDown":
        targetDay = day + 7;
        break;
      case "ArrowUp":
        targetDay = day - 7;
        break;
      case "Home":
        targetDay = 1;
        break;
      case "End":
        targetDay = 31;
        break;
      default:
        return;
    }

    if (targetDay < 1 || targetDay > 31) {
      return;
    }

    event.preventDefault();
    dayButtonRefs.current[targetDay - 1]?.focus();
  }

  return (
    <div className="flex flex-col gap-1.5">
      <PopoverTrigger
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!isDisabled) {
            setIsOpen(open);
          }
        }}
      >
        <Button
          type="button"
          variant="outline"
          size="lg"
          isDisabled={isDisabled}
          aria-label={ariaLabel}
          aria-invalid={isInvalid || undefined}
          className={cn(
            "h-10 w-full justify-start gap-2 px-3 font-normal",
            value === null && "text-muted-foreground",
            isInvalid && "border-destructive ring-3 ring-destructive/20",
            className,
          )}
        >
          <CalendarIcon
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="truncate text-start">{displayLabel}</span>
        </Button>

        <Popover placement="bottom start" className="w-68 p-3">
          <div className="flex flex-col gap-3">
            <p className="text-start text-xs font-medium text-muted-foreground">
              {t("gridHeading")}
            </p>

            <div className="grid grid-cols-7 gap-1">
              {DAYS_OF_MONTH.map((day) => {
                const isSelected = value === day;
                return (
                  <Button
                    key={day}
                    ref={(el) => {
                      dayButtonRefs.current[day - 1] = el;
                    }}
                    type="button"
                    variant={isSelected ? "default" : "ghost"}
                    size="sm"
                    aria-pressed={isSelected}
                    className="h-8 w-full px-0 font-mono text-xs tabular-nums"
                    onPress={() => selectDay(day)}
                    onKeyDown={(event) => handleDayKeyDown(event, day)}
                  >
                    {day}
                  </Button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
              <Button
                type="button"
                variant={value === 31 ? "secondary" : "outline"}
                size="sm"
                className="h-7 flex-1 text-xs"
                onPress={() => selectDay(31)}
              >
                {t("lastDayOfMonth")}
              </Button>

              {allowEmpty && value !== null ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2.5 text-xs text-muted-foreground"
                  onPress={() => selectDay(null)}
                >
                  {t("clear")}
                </Button>
              ) : null}
            </div>
          </div>
        </Popover>
      </PopoverTrigger>

      {showShortMonthNote && isEndOfMonthAdjustableDay(value) ? (
        <p className="text-start text-xs text-muted-foreground">
          {t("shortMonthNote")}
        </p>
      ) : null}
    </div>
  );
}
