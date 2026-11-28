"use client";

import type * as React from "react";
import {
  FieldError as FieldErrorPrimitive,
  type FieldErrorProps as FieldErrorPrimitiveProps,
  Label as LabelPrimitive,
  type LabelProps as LabelPrimitiveProps,
  Text as TextPrimitive,
  type TextProps as TextPrimitiveProps,
} from "react-aria-components";
import { cn } from "@/shared/lib/utils";

function FieldLabel({ className, ...props }: LabelPrimitiveProps) {
  return (
    <LabelPrimitive
      data-slot="field-label"
      className={cn(
        "text-start text-sm leading-none font-medium text-foreground select-none",
        className,
      )}
      {...props}
    />
  );
}

function FieldDescription({ className, ...props }: TextPrimitiveProps) {
  return (
    <TextPrimitive
      slot="description"
      data-slot="field-description"
      className={cn("text-start text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

function FieldError({
  className,
  ...props
}: Omit<FieldErrorPrimitiveProps, "className"> & { className?: string }) {
  return (
    <FieldErrorPrimitive
      data-slot="field-error"
      className={cn(
        "text-start text-xs font-medium text-destructive",
        className,
      )}
      {...props}
    />
  );
}

function FieldMessage({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      role="alert"
      data-slot="field-message"
      className={cn(
        "text-start text-xs font-medium text-destructive",
        className,
      )}
    >
      {children}
    </p>
  );
}

export { FieldDescription, FieldError, FieldLabel, FieldMessage };
