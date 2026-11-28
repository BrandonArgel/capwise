import type {
  CurrencyCode,
  CurrencyMinorUnits,
} from "@/shared/i18n/currencies";

const SAMPLE_MONTHLY_INCOME_BY_CURRENCY: Partial<Record<CurrencyCode, number>> =
  {
    MXN: 1_000_000, // 10,000.00
    USD: 250_000, // 2,500.00
    EUR: 150_000, // 1,500.00
    GBP: 200_000, // 2,000.00
    CAD: 300_000, // 3,000.00
    COP: 150_000_000, // 1,500,000.00
    ARS: 50_000_000, // 500,000.00
    BRL: 200_000, // 2,000.00
    CLP: 550_000, // 550,000 (0 decimals
    PEN: 150_000, // 1,500.00
    JPY: 250_000, // 250,000 (0 decimals)
    SAR: 600_000, // 6,000.00
    AED: 500_000, // 5,000.00
    KWD: 500_000, // 500.000 (3 decimals)
  };

function getFallbackSampleMinorUnits(minorUnits: CurrencyMinorUnits): number {
  if (minorUnits === 0) {
    return 250_000;
  }
  if (minorUnits === 3) {
    return 500_000;
  }
  return 250_000;
}

export function getSampleMonthlyIncomeMinorUnits(
  currencyCode: CurrencyCode,
  minorUnits: CurrencyMinorUnits,
): number {
  return (
    SAMPLE_MONTHLY_INCOME_BY_CURRENCY[currencyCode] ??
    getFallbackSampleMinorUnits(minorUnits)
  );
}
