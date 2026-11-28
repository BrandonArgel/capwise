"use client";

import { useTranslations } from "next-intl";
import type * as React from "react";
import { SocialAuthButtons } from "@/features/auth/components/social-auth-buttons";
import { Link } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Separator } from "@/shared/ui/separator";

interface AuthCardShellProps {
  locale: Locale;
  badge: string;
  title: string;
  subtitle: string;
  footerPrompt: string;
  footerLinkLabel: string;
  footerHref: "/login" | "/register";
  isBusy: boolean;
  onSocialError: (message: string) => void;
  topAlert?: React.ReactNode;
  children: React.ReactNode;
}

export function AuthCardShell({
  locale,
  badge,
  title,
  subtitle,
  footerPrompt,
  footerLinkLabel,
  footerHref,
  isBusy,
  onSocialError,
  topAlert,
  children,
}: AuthCardShellProps) {
  const tSocial = useTranslations("features.auth.social");

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="gap-2 text-start">
        <span className="inline-flex w-fit items-center rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          {badge}
        </span>
        <CardTitle className="text-2xl tracking-tight">{title}</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {topAlert}

        <SocialAuthButtons
          locale={locale}
          isDisabled={isBusy}
          onError={onSocialError}
        />

        <div className="flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-xs font-medium text-muted-foreground uppercase">
            {tSocial("or")}
          </span>
          <Separator className="flex-1" />
        </div>

        {children}
      </CardContent>

      <CardFooter className="justify-center border-t border-border pt-5">
        <p className="text-center text-sm text-muted-foreground">
          {footerPrompt}{" "}
          <Link
            href={footerHref}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {footerLinkLabel}
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
