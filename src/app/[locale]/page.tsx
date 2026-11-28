import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { LandingPage } from "@/features/landing/components/landing-page";
import { getSession } from "@/shared/auth/session";
import { type Direction, getDirection } from "@/shared/i18n/direction";
import { type Locale, routing } from "@/shared/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "pages.landing.metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

async function LandingWithSession({
  locale,
  direction,
}: {
  locale: Locale;
  direction: Direction;
}) {
  const session = await getSession();
  return (
    <LandingPage
      locale={locale}
      direction={direction}
      isAuthenticated={Boolean(session?.user)}
    />
  );
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const direction = getDirection(locale);

  return (
    <Suspense
      fallback={
        <LandingPage
          locale={locale}
          direction={direction}
          isAuthenticated={false}
        />
      }
    >
      <LandingWithSession locale={locale} direction={direction} />
    </Suspense>
  );
}
