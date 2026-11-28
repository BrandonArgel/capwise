"use client";

import {
  type CalendarDate,
  getLocalTimeZone,
  parseDate,
} from "@internationalized/date";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Calendar } from "@/shared/ui/calendar";
import { Popover, PopoverTrigger } from "@/shared/ui/popover";

interface DatePickerProps {
  value: string;
  onChange: (nextIsoDate: string) => void;
  minValue?: string;
  maxValue?: string;
  locale: string;
  placeholder?: string;
  ariaLabel?: string;
  isDisabled?: boolean;
  isInvalid?: boolean;
  className?: string;
}

function tryParseIsoDate(isoDate?: string): CalendarDate | undefined {
  if (!isoDate) {
    return undefined;
  }
  try {
    return parseDate(isoDate);
  } catch {
    return undefined;
  }
}

export function DatePicker({
  value,
  onChange,
  minValue,
  maxValue,
  locale,
  placeholder,
  ariaLabel,
  isDisabled = false,
  isInvalid = false,
  className,
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  const parsedValue = tryParseIsoDate(value);
  const parsedMin = tryParseIsoDate(minValue);
  const parsedMax = tryParseIsoDate(maxValue);

  const displayLabel = parsedValue
    ? parsedValue
        .toDate(getLocalTimeZone())
        .toLocaleDateString(locale, { dateStyle: "long" })
    : (placeholder ?? "");

  return (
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
          !parsedValue && "text-muted-foreground",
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

      <Popover placement="bottom start" className="w-auto p-0">
        <Calendar
          aria-label={ariaLabel}
          value={parsedValue}
          minValue={parsedMin}
          maxValue={parsedMax}
          onChange={(nextDate) => {
            onChange(nextDate.toString());
            setIsOpen(false);
          }}
        />
      </Popover>
    </PopoverTrigger>
  );
}
