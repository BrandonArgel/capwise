"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { FacebookIcon, GoogleIcon } from "@/assets/icons/o-auth";
import { signIn } from "@/shared/auth/auth-client";
import type { Locale } from "@/shared/i18n/routing";
import { Button } from "@/shared/ui/button";

type SocialProvider = "google" | "facebook";

interface SocialAuthButtonsProps {
  locale: Locale;
  isDisabled?: boolean;
  onError: (message: string) => void;
}

export function SocialAuthButtons({
  locale,
  isDisabled = false,
  onError,
}: SocialAuthButtonsProps) {
  const t = useTranslations("features.auth.social");
  const [pendingProvider, setPendingProvider] = useState<SocialProvider | null>(
    null,
  );

  async function handleSocialSignIn(provider: SocialProvider) {
    if (isDisabled || pendingProvider !== null) {
      return;
    }

    setPendingProvider(provider);
    try {
      const result = await signIn.social({
        provider,
        callbackURL: `/${locale}/dashboard`,
        errorCallbackURL: `/${locale}/login`,
      });

      if (result?.error) {
        onError(t("error"));
        setPendingProvider(null);
      }
    } catch {
      onError(t("error"));
      setPendingProvider(null);
    }
  }

  const buttonsDisabled = isDisabled || pendingProvider !== null;

  return (
    <div className="flex flex-col gap-2.5">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-10 w-full gap-2.5"
        isDisabled={buttonsDisabled}
        onPress={() => handleSocialSignIn("google")}
      >
        <GoogleIcon />
        <span>{t("google")}</span>
      </Button>

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-10 w-full gap-2.5"
        isDisabled={buttonsDisabled}
        onPress={() => handleSocialSignIn("facebook")}
      >
        <FacebookIcon />
        <span>{t("facebook")}</span>
      </Button>
    </div>
  );
}
