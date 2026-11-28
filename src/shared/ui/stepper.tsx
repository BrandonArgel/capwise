"use client";

import { CheckIcon, Loader2Icon } from "lucide-react";
import * as React from "react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

export type StepStatus = "completed" | "active" | "upcoming";

interface StepperContextValue {
  activeStep: number;
  onStepChange?: (step: number) => void;
  statusLabels?: Partial<Record<StepStatus, string>>;
}

const StepperContext = React.createContext<StepperContextValue | null>(null);

function useStepperContext() {
  const ctx = React.useContext(StepperContext);
  if (!ctx) {
    throw new Error("Stepper components must be used within <Stepper>");
  }
  return ctx;
}

interface StepperProps extends React.ComponentProps<"div"> {
  /** Índice base 0 del paso activo. */
  value: number;
  /** Permite navegar de vuelta al hacer clic en pasos completados. */
  onValueChange?: (step: number) => void;
  /** Etiquetas traducidas opcionales para lectores de pantalla (sr-only). */
  statusLabels?: Partial<Record<StepStatus, string>>;
}

function Stepper({
  value,
  onValueChange,
  statusLabels,
  className,
  ...props
}: StepperProps) {
  const ctx = React.useMemo(
    () => ({ activeStep: value, onStepChange: onValueChange, statusLabels }),
    [value, onValueChange, statusLabels],
  );

  return (
    <StepperContext.Provider value={ctx}>
      <div
        data-slot="stepper"
        className={cn("flex w-full flex-col gap-6", className)}
        {...props}
      />
    </StepperContext.Provider>
  );
}

interface StepperHeaderProps extends React.ComponentProps<"nav"> {
  label: string;
}

function StepperHeader({
  label,
  className,
  children,
  ...props
}: StepperHeaderProps) {
  return (
    <nav aria-label={label} data-slot="stepper-header" {...props}>
      <ol className={cn("flex w-full items-center gap-2 sm:gap-3", className)}>
        {children}
      </ol>
    </nav>
  );
}

interface StepperItemProps {
  /** Índice base 0 del paso. El número visible se calcula como value + 1. */
  value: number;
  title: string;
  subtitle?: string;
  className?: string;
}

function StepperItem({ value, title, subtitle, className }: StepperItemProps) {
  const { activeStep, onStepChange, statusLabels } = useStepperContext();

  const status: StepStatus =
    value < activeStep
      ? "completed"
      : value === activeStep
        ? "active"
        : "upcoming";

  const isCompleted = status === "completed";
  const isActive = status === "active";
  const isInteractive = isCompleted && Boolean(onStepChange);
  const statusLabel = statusLabels?.[status];

  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
          isCompleted && "bg-primary text-primary-foreground",
          isActive &&
            "bg-primary text-primary-foreground ring-4 ring-primary/15",
          status === "upcoming" &&
            "border border-border bg-muted text-muted-foreground",
        )}
      >
        {isCompleted ? <CheckIcon className="size-3.5" /> : value + 1}
      </span>

      <div
        className={cn(
          "min-w-0 flex-col text-start",
          isActive ? "flex" : "hidden sm:flex",
        )}
      >
        <span
          className={cn(
            "truncate text-xs sm:text-sm",
            isActive && "font-semibold text-foreground",
            isCompleted && "font-medium text-foreground",
            status === "upcoming" && "font-medium text-muted-foreground",
          )}
        >
          {title}
        </span>
        {subtitle ? (
          <span className="hidden truncate text-xs text-muted-foreground sm:block">
            {subtitle}
          </span>
        ) : null}
      </div>

      {statusLabel ? <span className="sr-only">({statusLabel})</span> : null}
    </>
  );

  return (
    <li
      data-slot="stepper-item"
      data-status={status}
      aria-current={isActive ? "step" : undefined}
      className={cn(
        "group flex min-w-0 flex-1 items-center gap-2 sm:gap-3 last:flex-none",
        className,
      )}
    >
      {isInteractive ? (
        <button
          type="button"
          onClick={() => onStepChange?.(value)}
          className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {content}
        </button>
      ) : (
        <div className="flex min-w-0 items-center gap-2.5">{content}</div>
      )}

      <span
        aria-hidden="true"
        data-slot="stepper-connector"
        className={cn(
          "h-px min-w-4 flex-1 transition-colors group-last:hidden",
          isCompleted ? "bg-primary" : "bg-border",
        )}
      />
    </li>
  );
}

interface StepperContentProps extends React.ComponentProps<"div"> {
  value: number;
}

function StepperContent({ value, className, ...props }: StepperContentProps) {
  const { activeStep } = useStepperContext();
  if (activeStep !== value) return null;

  return (
    <div
      data-slot="stepper-content"
      data-step={value}
      className={cn("flex flex-col gap-6", className)}
      {...props}
    />
  );
}

interface StepperActionsProps {
  backLabel?: string;
  nextLabel: string;
  pendingLabel?: string;
  onBack?: () => void;
  onNext?: () => void;
  nextType?: "button" | "submit";
  isBackDisabled?: boolean;
  isNextDisabled?: boolean;
  isPending?: boolean;
  hideBack?: boolean;
  className?: string;
}

function StepperActions({
  backLabel,
  nextLabel,
  pendingLabel,
  onBack,
  onNext,
  nextType = "button",
  isBackDisabled = false,
  isNextDisabled = false,
  isPending = false,
  hideBack = false,
  className,
}: StepperActionsProps) {
  const buttonContent = (
    <>
      {isPending ? (
        <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
      ) : null}
      <span>{isPending && pendingLabel ? pendingLabel : nextLabel}</span>
    </>
  );

  return (
    <div
      data-slot="stepper-actions"
      aria-busy={isPending}
      className={cn(
        "flex items-center justify-between gap-3 border-t border-border pt-5",
        className,
      )}
    >
      <div>
        {!hideBack && backLabel ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            isDisabled={isBackDisabled || isPending}
            onPress={onBack}
          >
            {backLabel}
          </Button>
        ) : null}
      </div>

      {nextType === "submit" ? (
        <Button
          key="stepper-submit"
          type="submit"
          variant="default"
          size="lg"
          isDisabled={isNextDisabled || isPending}
        >
          {buttonContent}
        </Button>
      ) : (
        <Button
          key="stepper-next"
          type="button"
          variant="default"
          size="lg"
          isDisabled={isNextDisabled || isPending}
          onPress={onNext}
        >
          {buttonContent}
        </Button>
      )}
    </div>
  );
}

export { Stepper, StepperActions, StepperContent, StepperHeader, StepperItem };
