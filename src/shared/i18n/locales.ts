import { normalizeSearchText } from "./countries";
import type { Direction } from "./direction";
import type { Locale } from "./routing";

export type MessageLocaleKey =
  | "en"
  | "es"
  | "zh-CN"
  | "zh-TW"
  | "fr"
  | "ar"
  | "pt"
  | "hi"
  | "bn"
  | "ru"
  | "it"
  | "ja";

export type LocaleCountryCode =
  | "US"
  | "GB"
  | "MX"
  | "ES"
  | "CN"
  | "TW"
  | "FR"
  | "CA"
  | "SA"
  | "AE"
  | "BR"
  | "PT"
  | "IN"
  | "BD"
  | "RU"
  | "IT"
  | "JP";

export interface LocaleMetadata {
  locale: Locale;
  countryCode: LocaleCountryCode;
  nativeName: string;
  englishName: string;
  shortLabel: string;
  direction: Direction;
  messagesKey: MessageLocaleKey;
  searchText: string;
}

interface RawLocaleDefinition {
  locale: Locale;
  countryCode: LocaleCountryCode;
  nativeName: string;
  englishName: string;
  direction: Direction;
  messagesKey: MessageLocaleKey;
  keywords: string;
}

const RAW_LOCALE_DEFINITIONS: readonly RawLocaleDefinition[] = [
  {
    locale: "en-US",
    countryCode: "US",
    nativeName: "English (United States)",
    englishName: "English (United States)",
    direction: "ltr",
    messagesKey: "en",
    keywords: "english usa america united states",
  },
  {
    locale: "en-GB",
    countryCode: "GB",
    nativeName: "English (United Kingdom)",
    englishName: "English (United Kingdom)",
    direction: "ltr",
    messagesKey: "en",
    keywords: "english uk britain great britain united kingdom",
  },
  {
    locale: "es-MX",
    countryCode: "MX",
    nativeName: "Español (México)",
    englishName: "Spanish (Mexico)",
    direction: "ltr",
    messagesKey: "es",
    keywords: "spanish espanol mexico latinoamerica",
  },
  {
    locale: "es-ES",
    countryCode: "ES",
    nativeName: "Español (España)",
    englishName: "Spanish (Spain)",
    direction: "ltr",
    messagesKey: "es",
    keywords: "spanish espanol spain espana castilian",
  },
  {
    locale: "zh-CN",
    countryCode: "CN",
    nativeName: "简体中文 (中国)",
    englishName: "Chinese Simplified (China)",
    direction: "ltr",
    messagesKey: "zh-CN",
    keywords: "chinese simplified mandarin china zhongwen jianti",
  },
  {
    locale: "zh-TW",
    countryCode: "TW",
    nativeName: "繁體中文 (台灣)",
    englishName: "Chinese Traditional (Taiwan)",
    direction: "ltr",
    messagesKey: "zh-TW",
    keywords: "chinese traditional taiwan zhongwen fanti",
  },
  {
    locale: "fr-FR",
    countryCode: "FR",
    nativeName: "Français (France)",
    englishName: "French (France)",
    direction: "ltr",
    messagesKey: "fr",
    keywords: "french francais france",
  },
  {
    locale: "fr-CA",
    countryCode: "CA",
    nativeName: "Français (Canada)",
    englishName: "French (Canada)",
    direction: "ltr",
    messagesKey: "fr",
    keywords: "french francais canada quebec",
  },
  {
    locale: "ar-SA",
    countryCode: "SA",
    nativeName: "العربية (السعودية)",
    englishName: "Arabic (Saudi Arabia)",
    direction: "rtl",
    messagesKey: "ar",
    keywords: "arabic saudi arabia ksa rtl",
  },
  {
    locale: "ar-AE",
    countryCode: "AE",
    nativeName: "العربية (الإمارات)",
    englishName: "Arabic (United Arab Emirates)",
    direction: "rtl",
    messagesKey: "ar",
    keywords: "arabic uae emirates dubai abu dhabi rtl",
  },
  {
    locale: "pt-BR",
    countryCode: "BR",
    nativeName: "Português (Brasil)",
    englishName: "Portuguese (Brazil)",
    direction: "ltr",
    messagesKey: "pt",
    keywords: "portuguese portugues brazil brasil",
  },
  {
    locale: "pt-PT",
    countryCode: "PT",
    nativeName: "Português (Portugal)",
    englishName: "Portuguese (Portugal)",
    direction: "ltr",
    messagesKey: "pt",
    keywords: "portuguese portugues portugal",
  },
  {
    locale: "hi-IN",
    countryCode: "IN",
    nativeName: "हिन्दी (भारत)",
    englishName: "Hindi (India)",
    direction: "ltr",
    messagesKey: "hi",
    keywords: "hindi india bharat",
  },
  {
    locale: "bn-BD",
    countryCode: "BD",
    nativeName: "বাংলা (বাংলাদেশ)",
    englishName: "Bengali (Bangladesh)",
    direction: "ltr",
    messagesKey: "bn",
    keywords: "bengali bangla bangladesh",
  },
  {
    locale: "ru-RU",
    countryCode: "RU",
    nativeName: "Русский (Россия)",
    englishName: "Russian (Russia)",
    direction: "ltr",
    messagesKey: "ru",
    keywords: "russian russkiy russia",
  },
  {
    locale: "it-IT",
    countryCode: "IT",
    nativeName: "Italiano (Italia)",
    englishName: "Italian (Italy)",
    direction: "ltr",
    messagesKey: "it",
    keywords: "italian italiano italy italia",
  },
  {
    locale: "ja-JP",
    countryCode: "JP",
    nativeName: "日本語 (日本)",
    englishName: "Japanese (Japan)",
    direction: "ltr",
    messagesKey: "ja",
    keywords: "japanese nihongo japan",
  },
];

export const LOCALE_METADATA_LIST: readonly LocaleMetadata[] =
  RAW_LOCALE_DEFINITIONS.map((item) => ({
    locale: item.locale,
    countryCode: item.countryCode,
    nativeName: item.nativeName,
    englishName: item.englishName,
    shortLabel: item.locale.toUpperCase(),
    direction: item.direction,
    messagesKey: item.messagesKey,
    searchText: normalizeSearchText(
      `${item.nativeName} ${item.englishName} ${item.locale} ${item.countryCode} ${item.keywords}`,
    ),
  }));

export const LOCALE_METADATA_BY_LOCALE = Object.fromEntries(
  LOCALE_METADATA_LIST.map((item) => [item.locale, item]),
) as Readonly<Record<Locale, LocaleMetadata>>;

export function getLocaleMetadata(locale: Locale): LocaleMetadata {
  return LOCALE_METADATA_BY_LOCALE[locale];
}

export function matchesLocaleQuery(
  option: LocaleMetadata,
  query: string,
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) {
    return true;
  }
  return option.searchText.includes(normalizedQuery);
}
