"use client";

import {
  Group as GroupPrimitive,
  type GroupProps as GroupPrimitiveProps,
  Input as InputPrimitive,
  type InputProps as InputPrimitiveProps,
  TextField as TextFieldPrimitive,
  type TextFieldProps as TextFieldPrimitiveProps,
} from "react-aria-components";
import { cn } from "@/shared/lib/utils";

function TextField({
  className,
  ...props
}: Omit<TextFieldPrimitiveProps, "className"> & { className?: string }) {
  return (
    <TextFieldPrimitive
      data-slot="text-field"
      className={cn("flex w-full flex-col gap-1.5", className)}
      {...props}
    />
  );
}

function InputGroup({
  className,
  ...props
}: Omit<GroupPrimitiveProps, "className"> & { className?: string }) {
  return (
    <GroupPrimitive
      data-slot="input-group"
      className={cn(
        "flex h-10 w-full items-center overflow-hidden rounded-lg border border-input bg-background text-sm transition-colors outline-none focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 dark:bg-input/30",
        className,
      )}
      {...props}
    />
  );
}

function TextInput({
  className,
  ...props
}: Omit<InputPrimitiveProps, "className"> & { className?: string }) {
  return (
    <InputPrimitive
      data-slot="text-input"
      className={cn(
        "h-10 w-full rounded-lg border border-input bg-background px-3 text-start text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 in-data-[slot=input-group]:h-full in-data-[slot=input-group]:flex-1 in-data-[slot=input-group]:rounded-none in-data-[slot=input-group]:border-0 in-data-[slot=input-group]:bg-transparent in-data-[slot=input-group]:shadow-none in-data-[slot=input-group]:ring-0 in-data-[slot=input-group]:focus-visible:border-transparent in-data-[slot=input-group]:focus-visible:ring-0 in-data-[slot=input-group]:data-invalid:ring-0 in-data-[slot=input-group]:aria-invalid:ring-0 in-data-[slot=input-group]:dark:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

export { InputGroup, TextField, TextInput };
