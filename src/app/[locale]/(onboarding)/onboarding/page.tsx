import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { OnboardingForm } from "@/features/onboarding/components/onboarding-form";
import {
  detectInitialCountry,
  getLocalizedCountryOptions,
} from "@/shared/i18n/countries";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/onboarding">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "features.onboarding.metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

function OnboardingFormSkeleton() {
  return (
    <Card className="w-full max-w-2xl animate-pulse">
      <CardHeader className="gap-3">
        <div className="h-5 w-40 rounded-full bg-muted" />
        <div className="h-7 w-3/4 rounded-md bg-muted" />
        <div className="h-4 w-full rounded-md bg-muted" />
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="h-16 w-full rounded-lg bg-muted" />
        <div className="h-16 w-full rounded-lg bg-muted" />
        <div className="h-10 w-full rounded-lg bg-muted" />
      </CardContent>
    </Card>
  );
}

async function OnboardingContent({ locale }: { locale: Locale }) {
  const requestHeaders = await headers();

  const { countryCode, currencyCode } = detectInitialCountry(requestHeaders);
  const countryOptions = getLocalizedCountryOptions(locale);

  return (
    <OnboardingForm
      locale={locale}
      initialCountryCode={countryCode}
      initialCurrencyCode={currencyCode}
      countryOptions={countryOptions}
    />
  );
}

export default async function OnboardingPage({
  params,
}: PageProps<"/[locale]/onboarding">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense fallback={<OnboardingFormSkeleton />}>
      <OnboardingContent locale={locale} />
    </Suspense>
  );
}
