import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { SettingsOverview } from "@/features/settings/components/settings-overview";
import {
  type SettingsCurrencyOptionDto,
  SUPPORTED_TWO_DECIMAL_CURRENCIES,
} from "@/features/settings/schemas/settings-schema";
import { getSettingsOverview } from "@/features/settings/server/queries/get-settings-overview";
import { getServerAuthState } from "@/shared/auth/session";
import {
  getCurrencyDisplayName,
  getCurrencySymbol,
} from "@/shared/i18n/currencies";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/settings">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "pages.settings.metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

function getTwoDecimalCurrencyOptions(
  locale: Locale,
): SettingsCurrencyOptionDto[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base" });

  return SUPPORTED_TWO_DECIMAL_CURRENCIES.map((code) => ({
    code,
    label: getCurrencyDisplayName(code, locale),
    symbol: getCurrencySymbol(code, locale),
  })).toSorted((a, b) => collator.compare(a.code, b.code));
}

function SettingsSkeleton() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="h-8 w-44 rounded-md bg-muted" />
        <div className="h-4 w-80 rounded-md bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="h-72">
          <CardHeader />
          <CardContent />
        </Card>
        <Card className="h-72" />
        <Card className="h-72" />
        <Card className="h-72" />
      </div>
    </div>
  );
}

async function SettingsContent({ locale }: { locale: Locale }) {
  const { user } = await getServerAuthState();

  if (!user) {
    return null;
  }

  const [overview, currencyOptions] = await Promise.all([
    getSettingsOverview(user.id),
    Promise.resolve(getTwoDecimalCurrencyOptions(locale)),
  ]);

  if (!overview) {
    return null;
  }

  return (
    <SettingsOverview
      locale={locale}
      overview={overview}
      currencyOptions={currencyOptions}
    />
  );
}

export default async function SettingsPage({
  params,
}: PageProps<"/[locale]/settings">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsContent locale={locale} />
    </Suspense>
  );
}
