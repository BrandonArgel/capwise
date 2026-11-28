"use client";

import { SearchIcon, XIcon } from "lucide-react";
import type * as React from "react";
import {
  Button as ButtonPrimitive,
  type ButtonProps as ButtonPrimitiveProps,
  Group as GroupPrimitive,
  type GroupProps as GroupPrimitiveProps,
  Input as InputPrimitive,
  type InputProps as InputPrimitiveProps,
  SearchField as SearchFieldPrimitive,
  type SearchFieldProps as SearchFieldPrimitiveProps,
} from "react-aria-components";
import { cn } from "@/shared/lib/utils";

function SearchField({
  className,
  ...props
}: Omit<SearchFieldPrimitiveProps, "className"> & { className?: string }) {
  return (
    <SearchFieldPrimitive
      data-slot="search-field"
      className={cn("group flex w-full flex-col gap-1.5", className)}
      {...props}
    />
  );
}

function SearchFieldGroup({
  className,
  children,
  ...props
}: Omit<GroupPrimitiveProps, "className" | "children"> & {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <GroupPrimitive
      data-slot="search-field-group"
      className={cn(
        "flex h-10 w-full items-center overflow-hidden rounded-lg border border-input bg-background text-sm transition-colors outline-none focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
        className,
      )}
      {...props}
    >
      <SearchIcon
        aria-hidden="true"
        className="ms-3 size-4 shrink-0 text-muted-foreground"
      />
      {children}
    </GroupPrimitive>
  );
}

function SearchFieldInput({
  className,
  ...props
}: Omit<InputPrimitiveProps, "className"> & { className?: string }) {
  return (
    <InputPrimitive
      data-slot="search-field-input"
      className={cn(
        "h-full w-full flex-1 bg-transparent ps-2.5 pe-2 text-start text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-search-cancel-button]:hidden",
        className,
      )}
      {...props}
    />
  );
}

function SearchFieldClear({
  className,
  ...props
}: Omit<ButtonPrimitiveProps, "className" | "children"> & {
  className?: string;
}) {
  return (
    <ButtonPrimitive
      data-slot="search-field-clear"
      className={cn(
        "me-1.5 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 group-data-empty:hidden",
        className,
      )}
      {...props}
    >
      <XIcon aria-hidden="true" className="size-3.5" />
    </ButtonPrimitive>
  );
}

export { SearchField, SearchFieldClear, SearchFieldGroup, SearchFieldInput };
