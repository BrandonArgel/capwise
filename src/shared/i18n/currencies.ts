import { formats } from "./formats";

export type CurrencyMinorUnits = 0 | 2 | 3;

const CURRENCY_MINOR_UNITS = {
  // 0 decimal places (ISO 4217)
  CLP: 0,
  JPY: 0,
  KRW: 0,
  PYG: 0,
  VND: 0,

  // 2 decimal places (ISO 4217)
  AED: 2,
  ARS: 2,
  AUD: 2,
  BDT: 2,
  BRL: 2,
  CAD: 2,
  CHF: 2,
  CNY: 2,
  COP: 2,
  EGP: 2,
  EUR: 2,
  GBP: 2,
  INR: 2,
  MAD: 2,
  MXN: 2,
  PEN: 2,
  QAR: 2,
  RUB: 2,
  SAR: 2,
  TWD: 2,
  USD: 2,
  UYU: 2,

  // 3 decimal places (ISO 4217)
  BHD: 3,
  JOD: 3,
  KWD: 3,
  OMR: 3,
  TND: 3,
} as const satisfies Record<string, CurrencyMinorUnits>;

export type CurrencyCode = keyof typeof CURRENCY_MINOR_UNITS;

const CURRENCY_CODES = Object.keys(CURRENCY_MINOR_UNITS) as CurrencyCode[];

const CURRENCY_CODE_SET = new Set<string>(CURRENCY_CODES);

export function isCurrencyCode(
  value: string | null | undefined,
): value is CurrencyCode {
  return typeof value === "string" && CURRENCY_CODE_SET.has(value);
}

export function getCurrencyMinorUnits(code: CurrencyCode): CurrencyMinorUnits {
  return CURRENCY_MINOR_UNITS[code];
}

export function getCurrencySymbol(
  currencyCode: CurrencyCode,
  locale: string,
): string {
  try {
    const parts = new Intl.NumberFormat(locale, {
      ...formats.number.currency,
      currency: currencyCode,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).formatToParts(0);
    return (
      parts.find((part) => part.type === "currency")?.value ?? currencyCode
    );
  } catch {
    return currencyCode;
  }
}

export function getCurrencyDisplayName(
  currencyCode: CurrencyCode,
  locale: string,
): string {
  try {
    const displayNames = new Intl.DisplayNames([locale], { type: "currency" });
    return displayNames.of(currencyCode) ?? currencyCode;
  } catch {
    return currencyCode;
  }
}

interface LocaleNumberSeparators {
  group: string;
  decimal: string;
}

const LOCALE_SEPARATORS_CACHE = new Map<string, LocaleNumberSeparators>();

function getLocaleNumberSeparators(locale: string): LocaleNumberSeparators {
  const cached = LOCALE_SEPARATORS_CACHE.get(locale);
  if (cached) {
    return cached;
  }

  try {
    const parts = new Intl.NumberFormat(locale, {
      useGrouping: "always",
    }).formatToParts(12345.6);
    const group = parts.find((part) => part.type === "group")?.value ?? ",";
    const decimal = parts.find((part) => part.type === "decimal")?.value ?? ".";
    const resolved = { group, decimal };
    LOCALE_SEPARATORS_CACHE.set(locale, resolved);
    return resolved;
  } catch {
    return { group: ",", decimal: "." };
  }
}

const ARABIC_INDIC_DIGIT_OFFSET = 0x0660;
const EXTENDED_ARABIC_INDIC_DIGIT_OFFSET = 0x06f0;

function normalizeLocaleDigits(input: string): string {
  let result = "";
  for (const char of input) {
    const codePoint = char.codePointAt(0);
    if (codePoint === undefined) {
      continue;
    }
    if (
      codePoint >= ARABIC_INDIC_DIGIT_OFFSET &&
      codePoint <= ARABIC_INDIC_DIGIT_OFFSET + 9
    ) {
      result += String(codePoint - ARABIC_INDIC_DIGIT_OFFSET);
    } else if (
      codePoint >= EXTENDED_ARABIC_INDIC_DIGIT_OFFSET &&
      codePoint <= EXTENDED_ARABIC_INDIC_DIGIT_OFFSET + 9
    ) {
      result += String(codePoint - EXTENDED_ARABIC_INDIC_DIGIT_OFFSET);
    } else if (char === "٫") {
      result += ".";
    } else if (char === "٬") {
      result += ",";
    } else {
      result += char;
    }
  }
  return result;
}

export type MoneyParseError =
  | "required"
  | "no_decimals_allowed"
  | "too_many_decimals"
  | "non_positive"
  | "too_large"
  | "invalid";

export type MoneyParseResult =
  | { ok: true; minorUnitsAmount: number }
  | { ok: false; error: MoneyParseError; isIncomplete?: boolean };

export function isHardMoneyParseError(result: MoneyParseResult): boolean {
  if (result.ok) {
    return false;
  }
  if (
    result.error === "no_decimals_allowed" ||
    result.error === "too_many_decimals" ||
    result.error === "too_large"
  ) {
    return true;
  }
  return result.error === "invalid" && !result.isIncomplete;
}

export const MAX_MONEY_MINOR_UNITS = 1_000_000_000_000_000;
const MAX_MONEY_MINOR_BIGINT = BigInt(MAX_MONEY_MINOR_UNITS);

const CURRENCY_CODE_PATTERN = CURRENCY_CODES.join("|");
const LEADING_SYMBOL_OR_CODE_REGEX = new RegExp(
  `^(?:US\\$|CA\\$|MX\\$|A\\$|R\\$|S\\/|د\\.ك|ر\\.س|د\\.إ|ج\\.م|ر\\.ق|د\\.ب|ر\\.ع|د\\.أ|د\\.ت|د\\.م\\.|CHF|kr|[$€£¥₹₩₽₫৳₪₺₴₦₱₡₲]|(?:${CURRENCY_CODE_PATTERN})(?=[\\s\\u00A0\\u202F\\d.,$€£¥₹₩₽₫৳₪₺₴₦₱₡₲]|$))+`,
  "i",
);
const TRAILING_SYMBOL_OR_CODE_REGEX = new RegExp(
  `(?:US\\$|CA\\$|MX\\$|A\\$|R\\$|S\\/|د\\.ك|ر\\.س|د\\.إ|ج\\.م|ر\\.ق|د\\.ب|ر\\.ع|د\\.أ|د\\.ت|د\\.م\\.|CHF|kr|[$€£¥₹₩₽₫৳₪₺₴₦₱₡₲]|(?:(?<=[\\s\\u00A0\\u202F\\d.,$€£¥₹₩₽₫৳₪₺₴₦₱₡₲])|^)(?:${CURRENCY_CODE_PATTERN}))+$`,
  "i",
);

function sanitizeMoneyInput(rawInput: string): {
  isEmpty: boolean;
  sanitized: string;
} {
  const withoutBidi = normalizeLocaleDigits(rawInput)
    .replace(/[\u200E\u200F\u202A-\u202E]/g, "")
    .trim();

  if (withoutBidi.length === 0) {
    return { isEmpty: true, sanitized: "" };
  }

  let current = withoutBidi;
  let previous = "";

  while (current !== previous) {
    previous = current;
    current = current
      .replace(LEADING_SYMBOL_OR_CODE_REGEX, "")
      .replace(TRAILING_SYMBOL_OR_CODE_REGEX, "")
      .trim();
  }

  const sanitized = current.replace(/[\s\u00A0\u202F]/g, "");
  return { isEmpty: false, sanitized };
}

function isValidThousandsGrouping(parts: string[]): boolean {
  return (
    parts.length > 1 &&
    parts[0] !== undefined &&
    /^\d{1,3}$/.test(parts[0]) &&
    parts.slice(1).every((part) => /^\d{3}$/.test(part))
  );
}

interface ParseMoneyInputOptions {
  allowZero?: boolean;
}

/**
 * Pure string + BigInt parser converting a localized decimal amount into
 * integer minor units (e.g., "1,234.56" en-US USD -> 123456, "1.234,56" es-ES USD -> 123456,
 * "12.345" KWD -> 12345, "1000" JPY -> 1000) without floating-point arithmetic.
 * Thousand and decimal separators are dictated strictly by the active UI `locale`.
 */
export function parseMoneyInputToMinorUnits(
  rawInput: string,
  minorUnits: CurrencyMinorUnits,
  locale: string,
  options?: ParseMoneyInputOptions,
): MoneyParseResult {
  const allowZero = options?.allowZero ?? false;
  const { isEmpty, sanitized } = sanitizeMoneyInput(rawInput);

  if (isEmpty) {
    return { ok: false, error: "required" };
  }

  if (
    sanitized.length === 0 ||
    sanitized.startsWith("-") ||
    sanitized.startsWith("+")
  ) {
    return { ok: false, error: "invalid" };
  }

  const { group, decimal } = getLocaleNumberSeparators(locale);
  const normalizedGroup = normalizeLocaleDigits(group).trim();
  const normalizedDecimal = normalizeLocaleDigits(decimal);
  const hasDistinctGroup =
    normalizedGroup.length > 0 && normalizedGroup !== normalizedDecimal;

  let cleaned = sanitized;

  if (minorUnits === 0) {
    if (cleaned.includes(normalizedDecimal)) {
      const decimalParts = cleaned.split(normalizedDecimal);
      if (decimalParts.length === 2) {
        let intSegment = decimalParts[0] ?? "";
        const fracSegment = decimalParts[1] ?? "";
        if (hasDistinctGroup && intSegment.includes(normalizedGroup)) {
          const groupParts = intSegment.split(normalizedGroup);
          if (isValidThousandsGrouping(groupParts)) {
            intSegment = groupParts.join("");
          }
        }
        if (/^\d*$/.test(intSegment) && /^\d*$/.test(fracSegment)) {
          return { ok: false, error: "no_decimals_allowed" };
        }
      }
      return { ok: false, error: "invalid" };
    }

    if (hasDistinctGroup && cleaned.includes(normalizedGroup)) {
      const groupParts = cleaned.split(normalizedGroup);
      if (isValidThousandsGrouping(groupParts)) {
        cleaned = groupParts.join("");
      } else if (
        (normalizedGroup === "." || normalizedGroup === ",") &&
        groupParts.length === 2 &&
        groupParts.every((part) => /^\d*$/.test(part))
      ) {
        return { ok: false, error: "no_decimals_allowed" };
      } else {
        return { ok: false, error: "invalid" };
      }
    }

    if (cleaned.includes(".") || cleaned.includes(",")) {
      const dotParts = cleaned.split(".");
      const commaParts = cleaned.split(",");
      if (
        (dotParts.length === 2 &&
          dotParts.every((part) => /^\d*$/.test(part))) ||
        (commaParts.length === 2 &&
          commaParts.every((part) => /^\d*$/.test(part)))
      ) {
        return { ok: false, error: "no_decimals_allowed" };
      }
      return { ok: false, error: "invalid" };
    }

    if (!/^\d+$/.test(cleaned)) {
      return { ok: false, error: "invalid" };
    }

    const minorBigInt = BigInt(cleaned);
    if (allowZero ? minorBigInt < BigInt(0) : minorBigInt <= BigInt(0)) {
      return { ok: false, error: "non_positive" };
    }
    if (minorBigInt > MAX_MONEY_MINOR_BIGINT) {
      return { ok: false, error: "too_large" };
    }
    return { ok: true, minorUnitsAmount: Number(minorBigInt) };
  }

  let integerPart = cleaned;
  let fractionalPart = "";

  if (cleaned.includes(normalizedDecimal)) {
    const segments = cleaned.split(normalizedDecimal);
    if (segments.length > 2) {
      return { ok: false, error: "invalid" };
    }
    integerPart = segments[0] ?? "";
    fractionalPart = segments[1] ?? "";

    if (hasDistinctGroup && fractionalPart.includes(normalizedGroup)) {
      return { ok: false, error: "invalid" };
    }

    if (hasDistinctGroup && integerPart.includes(normalizedGroup)) {
      integerPart = integerPart.split(normalizedGroup).join("");
    }

    if (
      (integerPart.length > 0 && !/^\d+$/.test(integerPart)) ||
      (fractionalPart.length > 0 && !/^\d+$/.test(fractionalPart))
    ) {
      return { ok: false, error: "invalid" };
    }

    if (fractionalPart.length === 0) {
      return { ok: false, error: "invalid", isIncomplete: true };
    }

    if (fractionalPart.length > minorUnits) {
      return { ok: false, error: "too_many_decimals" };
    }
  } else {
    if (hasDistinctGroup && integerPart.includes(normalizedGroup)) {
      const groupParts = integerPart.split(normalizedGroup);
      if (isValidThousandsGrouping(groupParts)) {
        integerPart = groupParts.join("");
      } else {
        return { ok: false, error: "invalid" };
      }
    }

    if (!/^\d+$/.test(integerPart)) {
      return { ok: false, error: "invalid" };
    }
  }

  const normalizedInteger = integerPart.length > 0 ? integerPart : "0";
  const paddedFraction = fractionalPart.padEnd(minorUnits, "0");
  const minorBigInt = BigInt(`${normalizedInteger}${paddedFraction}`);

  if (allowZero ? minorBigInt < BigInt(0) : minorBigInt <= BigInt(0)) {
    return { ok: false, error: "non_positive" };
  }

  if (minorBigInt > MAX_MONEY_MINOR_BIGINT) {
    return { ok: false, error: "too_large" };
  }

  return { ok: true, minorUnitsAmount: Number(minorBigInt) };
}

function minorUnitsToDecimalString(
  minorAmount: number,
  minorUnits: CurrencyMinorUnits,
): `${number}` {
  const value = BigInt(Math.trunc(minorAmount));
  const isNegative = value < BigInt(0);
  const absValue = isNegative ? -value : value;
  const sign = isNegative ? "-" : "";

  if (minorUnits === 0) {
    return `${sign}${absValue.toString()}` as `${number}`;
  }

  const divisor = BigInt(10) ** BigInt(minorUnits);
  const integerPart = absValue / divisor;
  const remainder = absValue % divisor;
  const fractionStr = remainder.toString().padStart(minorUnits, "0");

  return `${sign}${integerPart.toString()}.${fractionStr}` as `${number}`;
}

/**
 * Formats integer minor units as a locale-aware decimal string for text inputs
 * using pure BigInt division and Intl.NumberFormat(locale).
 */
export function formatMinorUnitsForInput(
  minorAmount: number,
  minorUnits: CurrencyMinorUnits,
  locale: string,
): string {
  const decimalString = minorUnitsToDecimalString(minorAmount, minorUnits);

  return new Intl.NumberFormat(locale, {
    useGrouping: true,
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
  }).format(decimalString);
}

/**
 * Formats integer minor units as a full localized ISO 4217 currency string
 * using `formats.number.currency` and pure BigInt decimal strings (no float drift).
 */
export function formatMinorUnitsAsCurrency(
  minorAmount: number,
  currencyCode: CurrencyCode,
  locale: string,
): string {
  const minorUnits = getCurrencyMinorUnits(currencyCode);
  const decimalString = minorUnitsToDecimalString(minorAmount, minorUnits);

  return new Intl.NumberFormat(locale, {
    ...formats.number.currency,
    currency: currencyCode,
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
  }).format(decimalString);
}
