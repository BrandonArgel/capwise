import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import type { CurrencySelectOption } from "@/features/accounts/components/account-form-dialog";
import { AccountsOverview } from "@/features/accounts/components/accounts-overview";
import {
  isSupportedAccountCurrencyCode,
  SUPPORTED_ACCOUNT_CURRENCY_CODES,
} from "@/features/accounts/schemas/account-schema";
import { listAccounts } from "@/features/accounts/server/queries/list-accounts";
import { listRecentTransfers } from "@/features/transactions/server/queries/list-recent-transfers";
import { getServerAuthState } from "@/shared/auth/session";
import { DEFAULT_CURRENCY_CODE } from "@/shared/i18n/countries";
import {
  getCurrencyDisplayName,
  getCurrencyMinorUnits,
  getCurrencySymbol,
} from "@/shared/i18n/currencies";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/accounts">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "features.accounts.metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
  };
}

function getLocalizedCurrencyOptions(locale: Locale): CurrencySelectOption[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base" });

  return SUPPORTED_ACCOUNT_CURRENCY_CODES.map((code) => ({
    code,
    label: getCurrencyDisplayName(code, locale),
    symbol: getCurrencySymbol(code, locale),
    minorUnits: getCurrencyMinorUnits(code),
  })).toSorted((a, b) => collator.compare(a.code, b.code));
}

function AccountsSkeleton() {
  return (
    <div className="flex w-full animate-pulse flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="h-8 w-44 rounded-md bg-muted" />
          <div className="h-4 w-72 rounded-md bg-muted" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="h-28" />
        <Card className="h-28" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="h-44">
          <CardHeader />
          <CardContent />
        </Card>
        <Card className="h-44" />
        <Card className="h-44" />
      </div>
    </div>
  );
}

async function AccountsContent({ locale }: { locale: Locale }) {
  const { user } = await getServerAuthState();

  if (!user) {
    return null;
  }

  const baseCurrency = isSupportedAccountCurrencyCode(user.baseCurrency)
    ? user.baseCurrency
    : DEFAULT_CURRENCY_CODE;

  const [accountData, recentTransfers, currencyOptions] = await Promise.all([
    listAccounts(user.id, { includeArchived: true, baseCurrency }),
    listRecentTransfers(user.id, 10),
    Promise.resolve(getLocalizedCurrencyOptions(locale)),
  ]);

  return (
    <AccountsOverview
      locale={locale}
      baseCurrency={baseCurrency}
      currencyOptions={currencyOptions}
      accounts={accountData.accounts}
      summariesByCurrency={accountData.summariesByCurrency}
      recentTransfers={recentTransfers}
    />
  );
}

export default async function AccountsPage({
  params,
}: PageProps<"/[locale]/accounts">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense fallback={<AccountsSkeleton />}>
      <AccountsContent locale={locale} />
    </Suspense>
  );
}
