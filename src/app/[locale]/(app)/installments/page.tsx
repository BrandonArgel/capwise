import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { isSupportedAccountCurrencyCode } from "@/features/accounts/schemas/account-schema";
import { InstallmentsOverview } from "@/features/installments/components/installments-overview";
import { listInstallmentPlans } from "@/features/installments/server/queries/list-installment-plans";
import { getServerAuthState } from "@/shared/auth/session";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/installments">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "features.installments.metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

function InstallmentsSkeleton() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="h-8 w-52 rounded-md bg-muted" />
          <div className="h-4 w-80 rounded-md bg-muted" />
        </div>
        <div className="h-9 w-40 rounded-lg bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="h-24" />
        <Card className="h-24" />
        <Card className="h-24" />
      </div>
      <Card className="h-56" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card className="h-60">
          <CardHeader />
          <CardContent />
        </Card>
        <Card className="h-60" />
        <Card className="h-60" />
      </div>
    </div>
  );
}

async function InstallmentsContent({ locale }: { locale: Locale }) {
  const { user } = await getServerAuthState();

  if (!user) {
    return null;
  }

  const baseCurrency = isSupportedAccountCurrencyCode(user.baseCurrency)
    ? user.baseCurrency
    : DEFAULT_CURRENCY_CODE;

  const overview = await listInstallmentPlans(user.id, { baseCurrency });

  return <InstallmentsOverview locale={locale} overview={overview} />;
}

export default async function InstallmentsPage({
  params,
}: PageProps<"/[locale]/installments">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense fallback={<InstallmentsSkeleton />}>
      <InstallmentsContent locale={locale} />
    </Suspense>
  );
}
