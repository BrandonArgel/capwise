import {
  type CurrencyCode,
  type CurrencyMinorUnits,
  getCurrencySymbol,
} from "./currencies";

export const SUPPORTED_COUNTRIES = [
  { code: "MX", currencyCode: "MXN", minorUnits: 2 },
  { code: "US", currencyCode: "USD", minorUnits: 2 },
  { code: "CO", currencyCode: "COP", minorUnits: 2 },
  { code: "ES", currencyCode: "EUR", minorUnits: 2 },
  { code: "AR", currencyCode: "ARS", minorUnits: 2 },
  { code: "BR", currencyCode: "BRL", minorUnits: 2 },
  { code: "CA", currencyCode: "CAD", minorUnits: 2 },
  { code: "GB", currencyCode: "GBP", minorUnits: 2 },
  { code: "JP", currencyCode: "JPY", minorUnits: 0 },
  { code: "SA", currencyCode: "SAR", minorUnits: 2 },
  { code: "KW", currencyCode: "KWD", minorUnits: 3 },
  { code: "AE", currencyCode: "AED", minorUnits: 2 },
  { code: "AU", currencyCode: "AUD", minorUnits: 2 },
  { code: "BD", currencyCode: "BDT", minorUnits: 2 },
  { code: "BH", currencyCode: "BHD", minorUnits: 3 },
  { code: "CH", currencyCode: "CHF", minorUnits: 2 },
  { code: "CL", currencyCode: "CLP", minorUnits: 0 },
  { code: "CN", currencyCode: "CNY", minorUnits: 2 },
  { code: "DE", currencyCode: "EUR", minorUnits: 2 },
  { code: "EG", currencyCode: "EGP", minorUnits: 2 },
  { code: "FR", currencyCode: "EUR", minorUnits: 2 },
  { code: "IN", currencyCode: "INR", minorUnits: 2 },
  { code: "IT", currencyCode: "EUR", minorUnits: 2 },
  { code: "JO", currencyCode: "JOD", minorUnits: 3 },
  { code: "KR", currencyCode: "KRW", minorUnits: 0 },
  { code: "MA", currencyCode: "MAD", minorUnits: 2 },
  { code: "OM", currencyCode: "OMR", minorUnits: 3 },
  { code: "PE", currencyCode: "PEN", minorUnits: 2 },
  { code: "PT", currencyCode: "EUR", minorUnits: 2 },
  { code: "PY", currencyCode: "PYG", minorUnits: 0 },
  { code: "QA", currencyCode: "QAR", minorUnits: 2 },
  { code: "RU", currencyCode: "RUB", minorUnits: 2 },
  { code: "TN", currencyCode: "TND", minorUnits: 3 },
  { code: "TW", currencyCode: "TWD", minorUnits: 2 },
  { code: "UY", currencyCode: "UYU", minorUnits: 2 },
  { code: "VN", currencyCode: "VND", minorUnits: 0 },
] as const satisfies readonly {
  code: string;
  currencyCode: CurrencyCode;
  minorUnits: CurrencyMinorUnits;
}[];

type SupportedCountry = (typeof SUPPORTED_COUNTRIES)[number];
export type SupportedCountryCode = SupportedCountry["code"];

export const DEFAULT_COUNTRY_CODE: SupportedCountryCode = "US";
export const DEFAULT_CURRENCY_CODE: CurrencyCode = "USD";

const COUNTRY_BY_CODE = new Map<SupportedCountryCode, SupportedCountry>(
  SUPPORTED_COUNTRIES.map((country) => [country.code, country]),
);

const COUNTRY_CODE_SET = new Set<string>(
  SUPPORTED_COUNTRIES.map((country) => country.code),
);

export function isCountryCode(
  value: string | null | undefined,
): value is SupportedCountryCode {
  return typeof value === "string" && COUNTRY_CODE_SET.has(value);
}

function getCurrencyForCountry(
  countryCode: SupportedCountryCode,
): CurrencyCode {
  return (
    COUNTRY_BY_CODE.get(countryCode)?.currencyCode ?? DEFAULT_CURRENCY_CODE
  );
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export interface LocalizedCountryOption {
  countryCode: SupportedCountryCode;
  countryName: string;
  currencyCode: CurrencyCode;
  currencySymbol: string;
  minorUnits: CurrencyMinorUnits;
  searchText: string;
}

function getCountryDisplayName(
  countryCode: SupportedCountryCode,
  locale: string,
): string {
  try {
    const displayNames = new Intl.DisplayNames([locale], { type: "region" });
    return displayNames.of(countryCode) ?? countryCode;
  } catch {
    return countryCode;
  }
}

export function getLocalizedCountryOptions(
  locale: string,
): LocalizedCountryOption[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base" });

  return SUPPORTED_COUNTRIES.map((entry) => {
    const countryName = getCountryDisplayName(entry.code, locale);
    const currencySymbol = getCurrencySymbol(entry.currencyCode, locale);
    const searchText = normalizeSearchText(
      `${countryName} ${entry.code} ${entry.currencyCode}`,
    );

    return {
      countryCode: entry.code,
      countryName,
      currencyCode: entry.currencyCode,
      currencySymbol,
      minorUnits: entry.minorUnits,
      searchText,
    };
  }).toSorted((a, b) => collator.compare(a.countryName, b.countryName));
}

interface DetectedCountryResult {
  countryCode: SupportedCountryCode;
  currencyCode: CurrencyCode;
}

const REGION_SUBTAG_REGEX = /^[a-z]{2,3}(?:-[a-z]{4})?-([a-z]{2})(?:-|$)/i;
const UNKNOWN_GEO_CODES = new Set(["XX", "T1"]);

function extractRegionFromAcceptLanguage(
  acceptLanguage: string | null,
): SupportedCountryCode | null {
  if (!acceptLanguage) {
    return null;
  }

  const parsedEntries = acceptLanguage
    .split(",")
    .map((entry, index) => {
      const [rawTag, ...params] = entry.trim().split(";");
      let quality = 1;
      for (const param of params) {
        const trimmed = param.trim();
        if (trimmed.startsWith("q=")) {
          const parsedQ = Number.parseFloat(trimmed.slice(2));
          if (!Number.isNaN(parsedQ)) {
            quality = parsedQ;
          }
        }
      }
      return { tag: rawTag?.trim() ?? "", quality, index };
    })
    .filter((entry) => entry.tag.length > 0 && entry.quality > 0)
    .toSorted((a, b) => b.quality - a.quality || a.index - b.index);

  for (const { tag } of parsedEntries) {
    const match = REGION_SUBTAG_REGEX.exec(tag);
    const candidate = match?.[1]?.toUpperCase();
    if (isCountryCode(candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Pure server-side country & currency detection from HTTP headers:
 * 1. x-vercel-ip-country / cf-ipcountry
 * 2. Region subtag from Accept-Language (e.g., es-MX -> MX)
 * 3. Safe fallback (US -> USD)
 */
export function detectInitialCountry(
  headers: Pick<Headers, "get">,
): DetectedCountryResult {
  const geoHeader =
    headers.get("x-vercel-ip-country") ?? headers.get("cf-ipcountry");

  if (geoHeader) {
    const normalizedGeo = geoHeader.trim().toUpperCase();
    if (!UNKNOWN_GEO_CODES.has(normalizedGeo) && isCountryCode(normalizedGeo)) {
      return {
        countryCode: normalizedGeo,
        currencyCode: getCurrencyForCountry(normalizedGeo),
      };
    }
  }

  const acceptLanguageCountry = extractRegionFromAcceptLanguage(
    headers.get("accept-language"),
  );
  if (acceptLanguageCountry) {
    return {
      countryCode: acceptLanguageCountry,
      currencyCode: getCurrencyForCountry(acceptLanguageCountry),
    };
  }

  return {
    countryCode: DEFAULT_COUNTRY_CODE,
    currencyCode: DEFAULT_CURRENCY_CODE,
  };
}
