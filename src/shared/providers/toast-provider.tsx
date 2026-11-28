"use client";

import { useHydrated, useTheme } from "@teispace/next-themes";
import { Toaster } from "@/shared/ui/sonner";
import { useAppLocale } from "./locale-provider";

type ToasterTheme = "light" | "dark";

export function ToastProvider() {
  const { resolvedTheme } = useTheme();
  const hydrated = useHydrated();
  const { direction } = useAppLocale();

  if (!hydrated) {
    return null;
  }

  const toasterTheme: ToasterTheme =
    resolvedTheme === "dark" ? "dark" : "light";

  return (
    <Toaster
      theme={toasterTheme}
      dir={direction}
      offset={12}
      position={direction === "rtl" ? "bottom-left" : "bottom-right"}
      richColors
    />
  );
}
