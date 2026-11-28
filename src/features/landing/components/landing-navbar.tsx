"use client";

import { useTheme } from "@teispace/next-themes";
import {
  ArrowRightIcon,
  CheckIcon,
  GlobeIcon,
  LandmarkIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, usePathname, useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Popover, PopoverTrigger } from "@/shared/ui/popover";

interface LandingNavbarProps {
  locale: Locale;
  isAuthenticated: boolean;
}

const LOCALE_OPTIONS: ReadonlyArray<{
  locale: Locale;
  prefix: string;
  shortLabel: string;
  label: string;
}> = [
  { locale: "en-US", prefix: "en", shortLabel: "EN", label: "English" },
  { locale: "es-MX", prefix: "es", shortLabel: "ES", label: "Español" },
  { locale: "ar-SA", prefix: "ar", shortLabel: "AR", label: "العربية" },
];

export function LandingNavbar({ locale, isAuthenticated }: LandingNavbarProps) {
  const t = useTranslations("pages.landing.nav");
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [isLocaleOpen, setIsLocaleOpen] = useState(false);

  const activePrefix = locale.split("-")[0]?.toLowerCase() ?? "en";
  const activeLocaleOption =
    LOCALE_OPTIONS.find(
      (opt) => opt.locale === locale || opt.prefix === activePrefix,
    ) ?? LOCALE_OPTIONS[0];

  function handleToggleTheme() {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="flex shrink-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <LandmarkIcon className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight text-foreground">
            Capwise
          </span>
        </a>

        <nav
          aria-label={t("ariaLabel")}
          className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex"
        >
          <a
            href="#features"
            className="transition-colors hover:text-foreground"
          >
            {t("features")}
          </a>
          <a
            href="#presets"
            className="transition-colors hover:text-foreground"
          >
            {t("presets")}
          </a>
          <a
            href="#how-it-works"
            className="transition-colors hover:text-foreground"
          >
            {t("howItWorks")}
          </a>
          <a href="#faq" className="transition-colors hover:text-foreground">
            {t("faq")}
          </a>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("toggleTheme")}
            onPress={handleToggleTheme}
          >
            <MoonIcon className="size-4 dark:hidden" aria-hidden="true" />
            <SunIcon className="hidden size-4 dark:block" aria-hidden="true" />
          </Button>

          <PopoverTrigger isOpen={isLocaleOpen} onOpenChange={setIsLocaleOpen}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1.5 px-2 font-mono text-xs"
              aria-label={t("changeLanguage")}
            >
              <GlobeIcon className="size-3.5" aria-hidden="true" />
              <span>{activeLocaleOption.shortLabel}</span>
            </Button>
            <Popover className="w-40 p-1.5" placement="bottom end">
              <div className="flex flex-col gap-0.5">
                {LOCALE_OPTIONS.map((option) => {
                  const isSelected =
                    option.locale === activeLocaleOption.locale;
                  return (
                    <Button
                      key={option.locale}
                      type="button"
                      variant={isSelected ? "secondary" : "ghost"}
                      size="sm"
                      className="w-full justify-between px-2.5"
                      onPress={() => {
                        setIsLocaleOpen(false);
                        router.replace(pathname, { locale: option.locale });
                      }}
                    >
                      <span>{option.label}</span>
                      {isSelected ? (
                        <CheckIcon className="size-3.5" aria-hidden="true" />
                      ) : null}
                    </Button>
                  );
                })}
              </div>
            </Popover>
          </PopoverTrigger>

          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: "default", size: "sm" }),
                "gap-1.5",
              )}
            >
              <span>{t("goToDashboard")}</span>
              <ArrowRightIcon
                className="size-3.5 rtl:rotate-180"
                aria-hidden="true"
              />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "hidden sm:inline-flex",
                )}
              >
                {t("signIn")}
              </Link>
              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "gap-1.5",
                )}
              >
                <span>{t("getStarted")}</span>
                <ArrowRightIcon
                  className="size-3.5 rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
