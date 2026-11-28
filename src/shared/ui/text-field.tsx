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
        "h-full w-full flex-1 bg-transparent px-3 text-start text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { InputGroup, TextField, TextInput };
