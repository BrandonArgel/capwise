"use client";

import { LandmarkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { LanguageCombobox } from "@/shared/components/language-combobox";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { Separator } from "@/shared/ui/separator";

interface LandingFooterProps {
  locale: Locale;
}

export function LandingFooter({ locale }: LandingFooterProps) {
  const t = useTranslations("pages.landing.footer");
  const tNav = useTranslations("pages.landing.nav");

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

          <LanguageCombobox
            locale={locale}
            placement="top end"
            ariaLabel={t("languageSwitcherLabel")}
            className="w-full sm:w-64"
          />
        </div>
      </div>
    </footer>
  );
}
