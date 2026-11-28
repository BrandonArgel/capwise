"use client";

import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { CapabilitiesBento } from "@/features/landing/components/capabilities-bento";
import { HeroBudgetPreview } from "@/features/landing/components/hero-budget-preview";
import { LandingFaq } from "@/features/landing/components/landing-faq";
import { LandingFooter } from "@/features/landing/components/landing-footer";
import { LandingNavbar } from "@/features/landing/components/landing-navbar";
import { PresetsCarousel } from "@/features/landing/components/presets-carousel";
import type { Direction } from "@/shared/i18n/direction";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { buttonVariants } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";

interface LandingPageProps {
  locale: Locale;
  direction: Direction;
  isAuthenticated: boolean;
}

const TRUST_KEYS = ["multiCurrency", "localesRtl", "jsonExport"] as const;
const STEP_ITEMS = [
  { key: "step1", number: "01" },
  { key: "step2", number: "02" },
  { key: "step3", number: "03" },
] as const;

export function LandingPage({
  locale,
  direction,
  isAuthenticated,
}: LandingPageProps) {
  const t = useTranslations("pages.landing");

  return (
    <div
      id="top"
      className="flex min-h-dvh flex-col bg-background text-foreground"
    >
      <LandingNavbar locale={locale} isAuthenticated={isAuthenticated} />

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20 lg:grid-cols-12 lg:gap-10 lg:px-8">
          <div className="flex flex-col items-start gap-6 text-start lg:col-span-6">
            <Badge variant="secondary">{t("hero.badge")}</Badge>

            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.1]">
              {t("hero.titlePrefix")}{" "}
              <span className="text-primary">{t("hero.titleHighlight")}</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("hero.subtitle")}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ variant: "default", size: "lg" }),
                    "h-10 gap-2 px-5",
                  )}
                >
                  <span>{t("nav.goToDashboard")}</span>
                  <ArrowRightIcon
                    className="size-4 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </Link>
              ) : (
                <Link
                  href="/register"
                  className={cn(
                    buttonVariants({ variant: "default", size: "lg" }),
                    "h-10 gap-2 px-5",
                  )}
                >
                  <span>{t("hero.primaryCta")}</span>
                  <ArrowRightIcon
                    className="size-4 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </Link>
              )}

              <a
                href="#presets"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-10 px-5",
                )}
              >
                {t("hero.secondaryCta")}
              </a>
            </div>

            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-muted-foreground sm:text-sm">
              {TRUST_KEYS.map((key) => (
                <li key={key} className="flex items-center gap-1.5">
                  <CheckIcon
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>{t(`hero.trust.${key}`)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <HeroBudgetPreview locale={locale} />
          </div>
        </section>

        <CapabilitiesBento locale={locale} />

        <PresetsCarousel
          direction={direction}
          isAuthenticated={isAuthenticated}
        />

        <section
          id="how-it-works"
          className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
        >
          <div className="mx-auto mb-10 flex max-w-2xl flex-col items-start gap-3 text-start sm:items-center sm:text-center">
            <Badge variant="secondary">{t("howItWorks.badge")}</Badge>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {t("howItWorks.title")}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("howItWorks.subtitle")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEP_ITEMS.map((step) => (
              <Card
                key={step.key}
                className="flex h-full flex-col text-start transition-colors hover:border-primary/40"
              >
                <CardHeader className="gap-3">
                  <span className="inline-flex w-fit items-center rounded-lg border border-border bg-muted/50 px-2.5 py-1 font-mono text-xs font-semibold text-primary tabular-nums">
                    {step.number}
                  </span>
                  <CardTitle className="text-lg">
                    {t(`howItWorks.steps.${step.key}.title`)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed">
                    {t(`howItWorks.steps.${step.key}.description`)}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <LandingFaq />

        <section className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-primary/10 blur-3xl"
            />
            <Card className="border-border bg-card text-center">
              <CardContent className="flex flex-col items-center gap-5 px-6 py-12 sm:px-12">
                <h2 className="max-w-xl text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                  {t("finalCta.title")}
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {t("finalCta.subtitle")}
                </p>
                <Link
                  href={isAuthenticated ? "/dashboard" : "/register"}
                  className={cn(
                    buttonVariants({ variant: "default", size: "lg" }),
                    "mt-1 h-10 gap-2 px-6",
                  )}
                >
                  <span>
                    {isAuthenticated
                      ? t("nav.goToDashboard")
                      : t("finalCta.cta")}
                  </span>
                  <ArrowRightIcon
                    className="size-4 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <LandingFooter locale={locale} />
    </div>
  );
}
