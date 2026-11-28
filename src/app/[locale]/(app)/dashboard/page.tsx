import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import { listAccounts } from "@/features/accounts/server/queries/list-accounts";
import { DashboardOverview } from "@/features/budget-periods/components/dashboard-overview";
import { getDashboardOverview } from "@/features/budget-periods/server/queries/get-dashboard-overview";
import { getServerAuthState } from "@/shared/auth/session";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Card } from "@/shared/ui/card";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/dashboard">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "pages.dashboard.metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

function DashboardSkeleton() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="h-5 w-36 rounded-full bg-muted" />
          <div className="h-8 w-56 rounded-md bg-muted" />
          <div className="h-4 w-72 rounded-md bg-muted" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-36 rounded-lg bg-muted" />
          <div className="h-9 w-24 rounded-lg bg-muted" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="h-24" />
        <Card className="h-24" />
        <Card className="h-24" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="h-96 lg:col-span-5" />
        <Card className="h-96 lg:col-span-7" />
      </div>
      <Card className="h-48" />
    </div>
  );
}

async function DashboardContent({ locale }: { locale: Locale }) {
  const { user } = await getServerAuthState();

  if (!user) {
    return null;
  }

  const baseCurrency = isSupportedAccountCurrencyCode(user.baseCurrency)
    ? user.baseCurrency
    : DEFAULT_CURRENCY_CODE;

  const [overview, accountList] = await Promise.all([
    getDashboardOverview(user.id),
    listAccounts(user.id, { includeArchived: false, baseCurrency }),
  ]);

  const targetCurrency = overview.period?.currencyCode ?? baseCurrency;
  const eligibleAccounts = accountList.accounts.filter(
    (account) => !account.isArchived && account.currencyCode === targetCurrency,
  );

  return (
    <DashboardOverview
      locale={locale}
      userName={user.name}
      overview={overview}
      eligibleAccounts={eligibleAccounts}
    />
  );
}

export default async function DashboardPage({
  params,
}: PageProps<"/[locale]/dashboard">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent locale={locale} />
    </Suspense>
  );
}
