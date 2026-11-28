"use client";

import { CheckIcon, GlobeIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CountryFlag } from "@/features/onboarding/components/country-flag";
import {
  isCountryCode,
  type LocalizedCountryOption,
  normalizeSearchText,
  type SupportedCountryCode,
} from "@/shared/i18n/countries";
import { FieldDescription, FieldLabel, FieldMessage } from "@/shared/ui/field";
import { Radio, RadioGroup } from "@/shared/ui/radio-group";
import { ScrollArea } from "@/shared/ui/scroll-area";
import {
  SearchField,
  SearchFieldClear,
  SearchFieldGroup,
  SearchFieldInput,
} from "@/shared/ui/search-field";

interface CountryCurrencySelectorProps {
  countryOptions: LocalizedCountryOption[];
  selectedCountryCode: SupportedCountryCode;
  selectedOption: LocalizedCountryOption | undefined;
  error: string | null;
  onSelectCountry: (code: SupportedCountryCode) => void;
}

export function CountryCurrencySelector({
  countryOptions,
  selectedCountryCode,
  selectedOption,
  error,
  onSelectCountry,
}: CountryCurrencySelectorProps) {
  const t = useTranslations("features.onboarding.country");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const normalizedQuery = normalizeSearchText(searchQuery);
  const filteredCountries =
    normalizedQuery.length === 0
      ? countryOptions
      : countryOptions.filter((option) =>
          option.searchText.includes(normalizedQuery),
        );

  return (
    <div className="flex flex-col gap-3">
      <SearchField
        aria-label={t("searchLabel")}
        value={searchQuery}
        onChange={setSearchQuery}
      >
        <FieldLabel>{t("searchLabel")}</FieldLabel>
        <SearchFieldGroup>
          <SearchFieldInput placeholder={t("searchPlaceholder")} />
          <SearchFieldClear aria-label={t("searchClear")} />
        </SearchFieldGroup>
      </SearchField>

      <RadioGroup
        value={selectedCountryCode}
        onChange={(nextValue) => {
          if (isCountryCode(nextValue)) {
            onSelectCountry(nextValue);
          }
        }}
        isInvalid={error !== null}
      >
        <FieldLabel>{t("label")}</FieldLabel>
        <FieldDescription>{t("description")}</FieldDescription>

        <ScrollArea className="max-h-60 rounded-xl border border-border/70 bg-muted/20 p-2">
          {filteredCountries.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {filteredCountries.map((country) => (
                <Radio
                  key={country.countryCode}
                  value={country.countryCode}
                  className="group flex cursor-pointer flex-col items-start gap-2 rounded-xl border border-border bg-card p-3 text-start transition-all select-none hover:border-primary/50 hover:bg-accent/40 data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-selected:border-primary data-selected:bg-primary/10 data-selected:ring-1 data-selected:ring-primary dark:bg-input/20 dark:data-selected:bg-primary/15"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <CountryFlag
                      code={country.countryCode}
                      className="h-5 w-7.5 rounded-[3px]"
                    />
                    <span className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground group-data-selected:border-primary/30 group-data-selected:bg-primary/15 group-data-selected:text-primary">
                      {country.currencyCode}
                    </span>
                  </div>
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <span className="line-clamp-1 text-sm font-medium text-foreground">
                      {country.countryName}
                    </span>
                    <span className="hidden size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground group-data-selected:inline-flex">
                      <CheckIcon className="size-2.5" aria-hidden="true" />
                    </span>
                  </div>
                </Radio>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
              <GlobeIcon
                aria-hidden="true"
                className="size-5 text-muted-foreground"
              />
              <p className="text-sm text-muted-foreground">{t("empty")}</p>
            </div>
          )}
        </ScrollArea>
      </RadioGroup>

      {selectedOption ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-start text-xs">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <CountryFlag code={selectedOption.countryCode} />
            <span>
              {selectedOption.countryName} · {selectedOption.currencyCode}
            </span>
          </div>
          <span className="font-medium text-primary">
            {t("currencySummary", {
              code: selectedOption.currencyCode,
              minorUnits: selectedOption.minorUnits,
            })}
          </span>
        </div>
      ) : null}

      {error ? <FieldMessage>{error}</FieldMessage> : null}
    </div>
  );
}
