"use client";

import { LandmarkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Separator } from "@/shared/ui/separator";

interface LandingFooterProps {
  locale: Locale;
}

const FOOTER_LOCALES: ReadonlyArray<{
  locale: Locale;
  prefix: string;
  label: string;
}> = [
  { locale: "en-US", prefix: "en", label: "English" },
  { locale: "es-MX", prefix: "es", label: "Español" },
  { locale: "ar-SA", prefix: "ar", label: "العربية" },
];

export function LandingFooter({ locale }: LandingFooterProps) {
  const t = useTranslations("pages.landing.footer");
  const tNav = useTranslations("pages.landing.nav");
  const router = useRouter();
  const pathname = usePathname();
  const activePrefix = locale.split("-")[0]?.toLowerCase() ?? "en";

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex flex-col items-start gap-2 text-start">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                <LandmarkIcon className="size-4" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight text-foreground">
                Capwise
              </span>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
              {t("tagline")}
            </p>
          </div>

          <nav
            aria-label={t("linksLabel")}
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
          >
            <a
              href="#features"
              className="transition-colors hover:text-foreground"
            >
              {tNav("features")}
            </a>
            <a
              href="#presets"
              className="transition-colors hover:text-foreground"
            >
              {tNav("presets")}
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-foreground"
            >
              {tNav("howItWorks")}
            </a>
            <a href="#faq" className="transition-colors hover:text-foreground">
              {tNav("faq")}
            </a>
            <Link
              href="/terms"
              className="transition-colors hover:text-foreground"
            >
              {t("terms")}
            </Link>
            <Link
              href="/privacy"
              className="transition-colors hover:text-foreground"
            >
              {t("privacy")}
            </Link>
          </nav>
        </div>

        <Separator />

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-xs text-muted-foreground">{t("copyright")}</p>

          <fieldset
            className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0"
            aria-label={t("languageSwitcherLabel")}
          >
            {FOOTER_LOCALES.map((option) => {
              const isSelected =
                option.locale === locale || option.prefix === activePrefix;
              return (
                <Button
                  key={option.locale}
                  type="button"
                  size="xs"
                  variant={isSelected ? "secondary" : "ghost"}
                  className={cn(
                    "px-2.5 text-xs",
                    isSelected
                      ? "font-medium text-foreground"
                      : "text-muted-foreground",
                  )}
                  onPress={() =>
                    router.replace(pathname, { locale: option.locale })
                  }
                >
                  {option.label}
                </Button>
              );
            })}
          </fieldset>
        </div>
      </div>
    </footer>
  );
}
