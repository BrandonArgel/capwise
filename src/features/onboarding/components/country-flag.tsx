"use client";

import {
  AE,
  AR,
  AU,
  BD,
  BH,
  BR,
  CA,
  CH,
  CL,
  CN,
  CO,
  DE,
  EG,
  ES,
  FR,
  GB,
  IN,
  IT,
  JO,
  JP,
  KR,
  KW,
  MA,
  MX,
  OM,
  PE,
  PT,
  PY,
  QA,
  RU,
  SA,
  TN,
  TW,
  US,
  UY,
  VN,
} from "country-flag-icons/react/3x2";
import { GlobeIcon } from "lucide-react";
import type { ComponentType, HTMLAttributes, SVGAttributes } from "react";
import {
  isCountryCode,
  type SupportedCountryCode,
} from "@/shared/i18n/countries";
import { cn } from "@/shared/lib/utils";

type FlagSvgProps = HTMLAttributes<HTMLElement & SVGElement> &
  SVGAttributes<HTMLElement & SVGElement>;

const FLAG_COMPONENTS: Record<
  SupportedCountryCode,
  ComponentType<FlagSvgProps>
> = {
  AE,
  AR,
  AU,
  BD,
  BH,
  BR,
  CA,
  CH,
  CL,
  CN,
  CO,
  DE,
  EG,
  ES,
  FR,
  GB,
  IN,
  IT,
  JO,
  JP,
  KR,
  KW,
  MA,
  MX,
  OM,
  PE,
  PT,
  PY,
  QA,
  RU,
  SA,
  TN,
  TW,
  US,
  UY,
  VN,
};

interface CountryFlagProps {
  code: SupportedCountryCode | string;
  className?: string;
}

export function CountryFlag({ code, className }: CountryFlagProps) {
  const normalizedCode = code.toUpperCase();

  if (!isCountryCode(normalizedCode)) {
    return (
      <GlobeIcon
        aria-hidden="true"
        className={cn("h-4 w-6 shrink-0 text-muted-foreground", className)}
      />
    );
  }

  const FlagSvg = FLAG_COMPONENTS[normalizedCode];

  return (
    <FlagSvg
      aria-hidden="true"
      className={cn(
        "h-4 w-6 shrink-0 rounded-xs object-cover ring-1 ring-border/40",
        className,
      )}
    />
  );
}
