"use client";

import {
  RadioGroup as RadioGroupPrimitive,
  type RadioGroupProps as RadioGroupPrimitiveProps,
  Radio as RadioPrimitive,
  type RadioProps as RadioPrimitiveProps,
} from "react-aria-components";
import { cn } from "@/shared/lib/utils";

function RadioGroup({
  className,
  ...props
}: Omit<RadioGroupPrimitiveProps, "className"> & { className?: string }) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("flex w-full flex-col gap-2", className)}
      {...props}
    />
  );
}

function Radio({
  className,
  ...props
}: Omit<RadioPrimitiveProps, "className"> & { className?: string }) {
  return (
    <RadioPrimitive
      data-slot="radio"
      className={cn(
        "outline-none data-disabled:pointer-events-none data-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Radio, RadioGroup };
