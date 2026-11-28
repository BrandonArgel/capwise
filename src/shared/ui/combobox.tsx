"use client";

import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import type * as React from "react";
import {
  Button as ButtonPrimitive,
  type ButtonProps as ButtonPrimitiveProps,
  ComboBox as ComboBoxPrimitive,
  type ComboBoxProps as ComboBoxPrimitiveProps,
  Group as GroupPrimitive,
  type GroupProps as GroupPrimitiveProps,
  Input as InputPrimitive,
  type InputProps as InputPrimitiveProps,
  ListBoxItem as ListBoxItemPrimitive,
  type ListBoxItemProps as ListBoxItemPrimitiveProps,
  ListBox as ListBoxPrimitive,
  type ListBoxProps as ListBoxPrimitiveProps,
  Popover as PopoverPrimitive,
  type PopoverProps as PopoverPrimitiveProps,
} from "react-aria-components";
import { cn } from "@/shared/lib/utils";

function ComboBox<T extends object>({
  className,
  ...props
}: Omit<ComboBoxPrimitiveProps<T>, "className"> & { className?: string }) {
  return (
    <ComboBoxPrimitive
      data-slot="combobox"
      className={cn("flex w-full flex-col gap-1.5", className)}
      {...props}
    />
  );
}

function ComboBoxFieldGroup({
  className,
  ...props
}: Omit<GroupPrimitiveProps, "className"> & { className?: string }) {
  return (
    <GroupPrimitive
      data-slot="combobox-group"
      className={cn(
        "flex h-10 w-full items-center overflow-hidden rounded-lg border border-input bg-background text-sm transition-colors outline-none focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 dark:bg-input/30",
        className,
      )}
      {...props}
    />
  );
}

function ComboBoxInput({
  className,
  ...props
}: Omit<InputPrimitiveProps, "className"> & { className?: string }) {
  return (
    <InputPrimitive
      data-slot="combobox-input"
      className={cn(
        "h-full w-full flex-1 bg-transparent ps-3 pe-2 text-start text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

function ComboBoxTrigger({
  className,
  ...props
}: Omit<ButtonPrimitiveProps, "className"> & { className?: string }) {
  return (
    <ButtonPrimitive
      data-slot="combobox-trigger"
      className={cn(
        "flex h-full shrink-0 items-center justify-center px-2.5 text-muted-foreground transition-colors outline-none hover:text-foreground",
        className,
      )}
      {...props}
    >
      <ChevronsUpDownIcon className="size-4" aria-hidden="true" />
    </ButtonPrimitive>
  );
}

function ComboBoxPopover({
  className,
  ...props
}: Omit<PopoverPrimitiveProps, "className"> & { className?: string }) {
  return (
    <PopoverPrimitive
      data-slot="combobox-popover"
      offset={6}
      className={cn(
        "z-50 max-h-72 w-(--trigger-width) overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md outline-none",
        className,
      )}
      {...props}
    />
  );
}

function ComboBoxListBox<T extends object>({
  className,
  ...props
}: Omit<ListBoxPrimitiveProps<T>, "className"> & { className?: string }) {
  return (
    <ListBoxPrimitive
      data-slot="combobox-listbox"
      className={cn("flex flex-col gap-0.5 outline-none", className)}
      {...props}
    />
  );
}

function ComboBoxItem<T extends object>({
  children,
  className,
  ...props
}: Omit<ListBoxItemPrimitiveProps<T>, "className" | "children"> & {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <ListBoxItemPrimitive
      data-slot="combobox-item"
      className={cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-md py-2 ps-2.5 pe-8 text-start text-sm outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-focused:bg-accent data-focused:text-accent-foreground data-selected:font-medium data-selected:text-primary",
        className,
      )}
      {...props}
    >
      {({ isSelected }) => (
        <>
          <span className="flex-1 truncate">{children}</span>
          {isSelected ? (
            <span className="pointer-events-none absolute inset-e-2 flex size-4 items-center justify-center text-primary">
              <CheckIcon className="size-4" aria-hidden="true" />
            </span>
          ) : null}
        </>
      )}
    </ListBoxItemPrimitive>
  );
}

export {
  ComboBox,
  ComboBoxFieldGroup,
  ComboBoxInput,
  ComboBoxItem,
  ComboBoxListBox,
  ComboBoxPopover,
  ComboBoxTrigger,
};
