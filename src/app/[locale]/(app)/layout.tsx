import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import type React from "react";
import { Suspense } from "react";
import { getServerAuthState } from "@/shared/auth/session";
import { AppSidebar } from "@/shared/components/app-sidebar";
import { SITE_NAME } from "@/shared/config/site";
import { getDirection } from "@/shared/i18n/direction";
import { redirect } from "@/shared/i18n/navigation";
import { type Locale, routing } from "@/shared/i18n/routing";
import { AuthProvider } from "@/shared/providers/auth-provider";
import { Card, CardContent, CardHeader } from "@/shared/ui/card";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/shared/ui/sidebar";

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

function AppLayoutSkeleton() {
  return (
    <div className="flex min-h-dvh w-full items-start justify-center bg-background px-4 py-8 sm:px-6 sm:py-10">
      <Card className="w-full max-w-4xl animate-pulse">
        <CardHeader className="gap-3">
          <div className="h-5 w-32 rounded-full bg-muted" />
          <div className="h-7 w-1/2 rounded-md bg-muted" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="h-14 w-full rounded-lg bg-muted" />
          <div className="h-10 w-32 rounded-lg bg-muted" />
        </CardContent>
      </Card>
    </div>
  );
}

async function AppRouteGuard({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const { user, hasCompletedOnboarding } = await getServerAuthState();

  if (!user) {
    return redirect({ href: "/login", locale });
  }

  if (!hasCompletedOnboarding) {
    return redirect({ href: "/onboarding", locale });
  }

  const direction = getDirection(locale);

  return (
    <AuthProvider isAuthenticated={true}>
      <SidebarProvider>
        <AppSidebar
          locale={locale}
          direction={direction}
          baseCurrency={user.baseCurrency}
          user={{
            name: user.name,
            email: user.email,
            image: user.image ?? null,
          }}
        />
        <SidebarInset className="min-w-0">
          <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/60">
            <SidebarTrigger />
            <span className="text-sm font-semibold tracking-tight text-foreground md:hidden">
              Capwise
            </span>
          </header>
          <div className="flex flex-1 flex-col items-center px-4 py-6 sm:px-6 sm:py-8">
            <div className="flex w-full max-w-6xl flex-col">{children}</div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </AuthProvider>
  );
}

export default async function AppLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <Suspense fallback={<AppLayoutSkeleton />}>
      <AppRouteGuard locale={locale}>{children}</AppRouteGuard>
    </Suspense>
  );
}
