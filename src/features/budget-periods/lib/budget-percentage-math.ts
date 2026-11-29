const ARABIC_INDIC_DIGIT_OFFSET = 0x0660;
const EXTENDED_ARABIC_INDIC_DIGIT_OFFSET = 0x06f0;

export const PERCENTAGE_TOTAL_UNITS = 100_000_000;
export const PERCENTAGE_TOTAL_UNITS_BIGINT = BigInt(PERCENTAGE_TOTAL_UNITS);
export const PERCENTAGE_HALF_TOTAL_UNITS_BIGINT = BigInt(
  PERCENTAGE_TOTAL_UNITS / 2,
);
export const PERCENTAGE_ONE_PERCENT = 1_000_000;
export const MIN_CATEGORY_PERCENTAGE = 5_000_000;
export const MAX_CATEGORY_PERCENTAGE = 95_000_000;

const PERCENTAGE_DISPLAY_HUNDREDTH_UNIT = PERCENTAGE_ONE_PERCENT / 100;

function normalizePercentageCharacters(raw: string): string {
  let result = "";
  for (const char of raw) {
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
    } else if (char === "٫" || char === ",") {
      result += ".";
    } else {
      result += char;
    }
  }
  return result.replace(/[\u200E\u200F\u202A-\u202E\s%٪]/g, "").trim();
}

/**
 * Converts a target category money amount in integer minor units to 6-decimal
 * percentage units (`100_000_000 = 100%`) using pure `BigInt` half-up rounding,
 * clamped to `[MIN_CATEGORY_PERCENTAGE, MAX_CATEGORY_PERCENTAGE]`.
 * Returns `0` if `incomeMinorUnits <= 0`.
 */
export function amountToPercentageUnits(
  amountMinorUnits: bigint,
  incomeMinorUnits: bigint,
): number {
  if (incomeMinorUnits <= BigInt(0)) {
    return 0;
  }

  if (amountMinorUnits <= BigInt(0)) {
    return MIN_CATEGORY_PERCENTAGE;
  }

  const rawUnits =
    (amountMinorUnits * PERCENTAGE_TOTAL_UNITS_BIGINT +
      incomeMinorUnits / BigInt(2)) /
    incomeMinorUnits;

  const minUnits = BigInt(MIN_CATEGORY_PERCENTAGE);
  const maxUnits = BigInt(MAX_CATEGORY_PERCENTAGE);

  if (rawUnits < minUnits) {
    return MIN_CATEGORY_PERCENTAGE;
  }
  if (rawUnits > maxUnits) {
    return MAX_CATEGORY_PERCENTAGE;
  }
  return Number(rawUnits);
}

/**
 * Converts 6-decimal percentage units (`100_000_000 = 100%`) back into
 * integer minor units using pure `BigInt` half-up rounding.
 */
export function percentageUnitsToAmount(
  percentageUnits: number,
  incomeMinorUnits: bigint,
): bigint {
  if (incomeMinorUnits <= BigInt(0) || percentageUnits <= 0) {
    return BigInt(0);
  }

  return (
    (incomeMinorUnits * BigInt(Math.trunc(percentageUnits)) +
      PERCENTAGE_HALF_TOTAL_UNITS_BIGINT) /
    PERCENTAGE_TOTAL_UNITS_BIGINT
  );
}

/**
 * Formats integer percentage units (`0..100_000_000`) rounded to 2 display
 * decimal places without floating-point drift (e.g., `25_000_000` -> `"25"`,
 * `22_500_000` -> `"22.5"`, `22_222_222` -> `"22.22"`).
 */
export function formatPercentageUnits(units: number): string {
  const truncated = Math.trunc(units);
  const sign = truncated < 0 ? "-" : "";
  const roundedHundredths = Math.round(
    Math.abs(truncated) / PERCENTAGE_DISPLAY_HUNDREDTH_UNIT,
  );
  const whole = Math.floor(roundedHundredths / 100);
  const remainder = roundedHundredths % 100;

  if (remainder === 0) {
    return `${sign}${whole}`;
  }

  const trimmedFraction = String(remainder).padStart(2, "0").replace(/0+$/, "");

  return `${sign}${whole}.${trimmedFraction}`;
}

/**
 * Pure string parser converting a percentage input (up to 6 decimal places)
 * into integer units (`0..100_000_000`) with zero floating-point arithmetic.
 * Returns `null` when empty, malformed, or out of range.
 */
export function parsePercentageInputToUnits(raw: string): number | null {
  const normalized = normalizePercentageCharacters(raw);
  if (normalized.length === 0) {
    return null;
  }

  const match = /^(\d{0,3})(?:\.(\d{0,6}))?$/.exec(normalized);
  if (!match) {
    return null;
  }

  const wholePart = match[1] ?? "";
  const fracPart = match[2] ?? "";
  if (wholePart.length === 0 && fracPart.length === 0) {
    return null;
  }

  const whole = wholePart.length > 0 ? Number.parseInt(wholePart, 10) : 0;
  const fraction = Number.parseInt(fracPart.padEnd(6, "0"), 10);
  const units = whole * PERCENTAGE_ONE_PERCENT + fraction;

  if (units < 0 || units > PERCENTAGE_TOTAL_UNITS) {
    return null;
  }

  return units;
}
