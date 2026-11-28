"use client";

import { ThemeProvider } from "@teispace/next-themes";
import { type AbstractIntlMessages, NextIntlClientProvider } from "next-intl";
import type React from "react";
import { type AccentColor, DEFAULT_ACCENT_COLOR } from "@/shared/config/colors";
import { formats } from "@/shared/i18n/formats";
import { AccentProvider } from "./accent-provider";
import { AuthProvider } from "./auth-provider";
import { LocaleProvider } from "./locale-provider";
import { ReactAriaProvider } from "./react-aria-provider";
import { ToastProvider } from "./toast-provider";

interface AppProviderProps {
  children: React.ReactNode;
  appColor?: AccentColor;
  messages: AbstractIntlMessages;
  locale: string;
  timeZone?: string;
  isAuthenticated?: boolean;
}

export function AppProvider({
  children,
  appColor = DEFAULT_ACCENT_COLOR,
  messages,
  locale,
  timeZone = "UTC",
  isAuthenticated = false,
}: AppProviderProps) {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      formats={formats}
      timeZone={timeZone}
    >
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
        noScript
      >
        <AccentProvider initialColor={appColor}>
          <LocaleProvider>
            <ReactAriaProvider locale={locale}>
              <AuthProvider isAuthenticated={isAuthenticated}>
                {children}
                <ToastProvider />
              </AuthProvider>
            </ReactAriaProvider>
          </LocaleProvider>
        </AccentProvider>
      </ThemeProvider>
    </NextIntlClientProvider>
  );
}
