"use client";

import {
  AE,
  BD,
  BR,
  CA,
  CN,
  ES,
  FR,
  GB,
  IN,
  IT,
  JP,
  MX,
  PT,
  RU,
  SA,
  TW,
  US,
} from "country-flag-icons/react/3x2";
import type { ComponentType, HTMLAttributes, SVGAttributes } from "react";
import {
  getLocaleMetadata,
  type LocaleCountryCode,
} from "@/shared/i18n/locales";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";

type FlagSvgProps = HTMLAttributes<HTMLElement & SVGElement> &
  SVGAttributes<HTMLElement & SVGElement>;

const LOCALE_FLAG_COMPONENTS: Record<
  LocaleCountryCode,
  ComponentType<FlagSvgProps>
> = {
  AE,
  BD,
  BR,
  CA,
  CN,
  ES,
  FR,
  GB,
  IN,
  IT,
  JP,
  MX,
  PT,
  RU,
  SA,
  TW,
  US,
};

interface LocaleFlagProps {
  locale: Locale;
  className?: string;
}

export function LocaleFlag({ locale, className }: LocaleFlagProps) {
  const { countryCode } = getLocaleMetadata(locale);
  const FlagSvg = LOCALE_FLAG_COMPONENTS[countryCode];

  return (
    <FlagSvg
      aria-hidden="true"
      className={cn(
        "h-3.5 w-5 shrink-0 rounded-[2px] object-cover ring-1 ring-border/40",
        className,
      )}
    />
  );
}
