import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import type React from "react";
import { Suspense } from "react";
import { getServerAuthState } from "@/shared/auth/session";
import { SITE_NAME } from "@/shared/config/site";
import { redirect } from "@/shared/i18n/navigation";
import { type Locale, routing } from "@/shared/i18n/routing";
import { AuthProvider } from "@/shared/providers/auth-provider";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";

export const metadata: Metadata = {
  title: {
    default: SITE_NAME,
    template: "%s",
  },
  robots: {
    index: false,
    follow: false,
  },
};

function OnboardingLayoutSkeleton() {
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

async function OnboardingRouteGuard({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const { user, hasCompletedOnboarding } = await getServerAuthState();

  if (!user) {
    redirect({ href: "/login", locale });
  }

  if (hasCompletedOnboarding) {
    redirect({ href: "/dashboard", locale });
  }

  return <AuthProvider isAuthenticated={true}>{children}</AuthProvider>;
}

export default async function OnboardingLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10 text-foreground sm:px-6">
      <main className="flex w-full max-w-2xl flex-col items-center">
        <Suspense fallback={<OnboardingLayoutSkeleton />}>
          <OnboardingRouteGuard locale={locale}>
            {children}
          </OnboardingRouteGuard>
        </Suspense>
      </main>
    </div>
  );
}
