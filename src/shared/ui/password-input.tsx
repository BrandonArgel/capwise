"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type * as React from "react";
import { useState } from "react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

interface PasswordInputProps
  extends Omit<React.ComponentProps<typeof Input>, "type"> {
  isDisabled?: boolean;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
}

export function PasswordInput({
  className,
  disabled,
  isDisabled,
  showPasswordLabel,
  hidePasswordLabel,
  ...props
}: PasswordInputProps) {
  const t = useTranslations("common.actions");
  const [isVisible, setIsVisible] = useState(false);

  const isFieldDisabled = Boolean(disabled || isDisabled);
  const resolvedShowLabel = showPasswordLabel ?? t("showPassword");
  const resolvedHideLabel = hidePasswordLabel ?? t("hidePassword");

  return (
    <div className="relative w-full">
      <Input
        type={isVisible ? "text" : "password"}
        disabled={isFieldDisabled}
        className={cn("h-10 pe-10 text-start", className)}
        {...props}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={isVisible ? resolvedHideLabel : resolvedShowLabel}
        aria-pressed={isVisible}
        isDisabled={isFieldDisabled}
        onPress={() => setIsVisible((prev) => !prev)}
        className="absolute top-1/2 end-1.5 -translate-y-1/2 text-muted-foreground hover:bg-transparent hover:text-foreground"
      >
        {isVisible ? (
          <EyeOffIcon className="size-4" aria-hidden="true" />
        ) : (
          <EyeIcon className="size-4" aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
