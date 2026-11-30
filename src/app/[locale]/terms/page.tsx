import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { LegalPageShell } from "@/features/legal/components/legal-page-shell";
import { getSession } from "@/shared/auth/session";
import { buildPublicPageMetadata } from "@/shared/config/site";
import { Link } from "@/shared/i18n/navigation";
import { type Locale, routing } from "@/shared/i18n/routing";
import { Badge } from "@/shared/ui/badge";
import { Separator } from "@/shared/ui/separator";

const TERMS_SECTIONS = [
  "disclaimer",
  "responsibility",
  "availability",
] as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const t = await getTranslations({
    locale,
    namespace: "pages.seo.terms",
  });

  return buildPublicPageMetadata({
    locale,
    path: "/terms",
    title: t("title"),
    description: t("description"),
    ogAlt: t("ogAlt"),
  });
}

async function TermsContent({
  locale,
  isAuthenticated,
}: {
  locale: Locale;
  isAuthenticated: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "pages.terms" });

  return (
    <LegalPageShell locale={locale} isAuthenticated={isAuthenticated}>
      <article className="flex flex-col gap-8">
        <header className="flex flex-col items-start gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{t("badge")}</Badge>
            <Badge variant="outline" className="font-mono tabular-nums">
              {t("lastUpdated")}
            </Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {t("title")}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("subtitle")}
          </p>
        </header>

        <Separator />

        <div className="flex flex-col gap-6">
          {TERMS_SECTIONS.map((key) => (
            <section
              key={key}
              className="flex flex-col gap-2 rounded-xl border border-border bg-card p-6"
            >
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {t(`sections.${key}.title`)}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t(`sections.${key}.body`)}
              </p>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link
            href="/privacy"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {t("relatedPrivacy")}
          </Link>
          <Link
            href="/privacy#data-deletion"
            className="font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("relatedDeletion")}
          </Link>
        </div>
      </article>
    </LegalPageShell>
  );
}

async function TermsWithSession({ locale }: { locale: Locale }) {
  const session = await getSession();
  return (
    <TermsContent locale={locale} isAuthenticated={Boolean(session?.user)} />
  );
}

export default async function TermsPage({
  params,
}: PageProps<"/[locale]/terms">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense
      fallback={<TermsContent locale={locale} isAuthenticated={false} />}
    >
      <TermsWithSession locale={locale} />
    </Suspense>
  );
}
