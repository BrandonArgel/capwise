import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import { DebtsOverview } from "@/features/debts/components/debts-overview";
import { getDebtsOverview } from "@/features/debts/server/queries/get-debts-overview";
import { getServerAuthState } from "@/shared/auth/session";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/debts">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "pages.debts",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

function DebtsSkeleton() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="h-8 w-56 rounded-md bg-muted" />
          <div className="h-4 w-80 rounded-md bg-muted" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="h-24" />
        <Card className="h-24" />
        <Card className="h-24" />
        <Card className="h-24" />
      </div>
      <Card className="h-80">
        <CardHeader />
        <CardContent />
      </Card>
      <Card className="h-64" />
    </div>
  );
}

async function DebtsContent({ locale }: { locale: Locale }) {
  const { user } = await getServerAuthState();

  if (!user) {
    return null;
  }

  const baseCurrency = isSupportedAccountCurrencyCode(user.baseCurrency)
    ? user.baseCurrency
    : DEFAULT_CURRENCY_CODE;

  const overview = await getDebtsOverview(user.id, { baseCurrency });

  return <DebtsOverview locale={locale} overview={overview} />;
}

export default async function DebtsPage({
  params,
}: PageProps<"/[locale]/debts">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense fallback={<DebtsSkeleton />}>
      <DebtsContent locale={locale} />
    </Suspense>
  );
}
