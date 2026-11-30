"use client";

import { CheckIcon, ChevronDownIcon, ChevronsUpDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type * as React from "react";
import { useState } from "react";
import { LocaleFlag } from "@/shared/components/locale-flag";
import {
  getLocaleMetadata,
  LOCALE_METADATA_LIST,
  matchesLocaleQuery,
} from "@/shared/i18n/locales";
import { usePathname, useRouter } from "@/shared/i18n/navigation";
import type { Locale } from "@/shared/i18n/routing";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Popover, PopoverTrigger } from "@/shared/ui/popover";
import {
  SearchField,
  SearchFieldClear,
  SearchFieldGroup,
  SearchFieldInput,
} from "@/shared/ui/search-field";

interface LanguageComboboxProps {
  locale: Locale;
  variant?: "default" | "compact";
  placement?: React.ComponentProps<typeof Popover>["placement"];
  ariaLabel?: string;
  className?: string;
}

export function LanguageCombobox({
  locale,
  variant = "default",
  placement = "bottom start",
  ariaLabel,
  className,
}: LanguageComboboxProps) {
  const t = useTranslations("common.languageSwitcher");
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");

  const activeLocale = getLocaleMetadata(locale);
  const filteredLocales = LOCALE_METADATA_LIST.filter((option) =>
    matchesLocaleQuery(option, query),
  );

  function handleOpenChange(open: boolean) {
    setIsOpen(open);
    if (!open) {
      setQuery("");
    }
  }

  function handleSelectLocale(nextLocale: Locale) {
    setIsOpen(false);
    setQuery("");

    if (nextLocale === locale) {
      return;
    }

    const search = typeof window !== "undefined" ? window.location.search : "";
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    router.replace(`${pathname}${search}${hash}`, { locale: nextLocale });
  }

  return (
    <PopoverTrigger isOpen={isOpen} onOpenChange={handleOpenChange}>
      {variant === "compact" ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={ariaLabel ?? t("label")}
          className={cn("gap-1.5 px-2 font-mono text-xs", className)}
        >
          <LocaleFlag locale={activeLocale.locale} />
          <span>{activeLocale.shortLabel}</span>
          <ChevronDownIcon
            className="size-3 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="default"
          aria-label={ariaLabel ?? t("label")}
          className={cn(
            "h-10 w-full justify-between gap-2 px-3 font-normal",
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <LocaleFlag locale={activeLocale.locale} />
            <span className="truncate text-start text-sm text-foreground">
              {activeLocale.nativeName}
            </span>
          </span>
          <ChevronsUpDownIcon
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </Button>
      )}

      <Popover placement={placement} className="w-72 gap-2 p-2">
        <SearchField
          aria-label={t("searchPlaceholder")}
          value={query}
          onChange={setQuery}
        >
          <SearchFieldGroup className="h-9">
            <SearchFieldInput
              autoFocus
              placeholder={t("searchPlaceholder")}
              onKeyDown={(event) => {
                if (event.key === "Enter" && filteredLocales.length > 0) {
                  event.preventDefault();
                  const firstMatch = filteredLocales[0];
                  if (firstMatch) {
                    handleSelectLocale(firstMatch.locale);
                  }
                }
              }}
            />
            <SearchFieldClear aria-label={t("clearSearch")} />
          </SearchFieldGroup>
        </SearchField>

        <div className="max-h-60 space-y-0.5 overflow-y-auto">
          {filteredLocales.length > 0 ? (
            filteredLocales.map((option) => {
              const isSelected = option.locale === locale;
              return (
                <Button
                  key={option.locale}
                  type="button"
                  aria-current={isSelected ? "true" : undefined}
                  variant={isSelected ? "secondary" : "ghost"}
                  size="sm"
                  className={cn(
                    "h-auto w-full justify-between gap-2 px-2.5 py-2 font-normal",
                    isSelected
                      ? "bg-muted font-medium text-foreground"
                      : "text-foreground",
                  )}
                  onPress={() => handleSelectLocale(option.locale)}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <LocaleFlag locale={option.locale} />
                    <span className="truncate text-start text-sm">
                      {option.nativeName}
                    </span>
                  </span>
                  {isSelected ? (
                    <CheckIcon
                      className="ms-auto size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                </Button>
              );
            })
          ) : (
            <p className="py-6 text-center text-xs text-muted-foreground">
              {t("noResults")}
            </p>
          )}
        </div>
      </Popover>
    </PopoverTrigger>
  );
}
