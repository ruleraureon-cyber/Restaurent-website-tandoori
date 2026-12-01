export type Currency = "GBP" | "USD";
export type Country = "GB" | "US";

export const COUNTRY: Record<Country, { name: string; currency: Currency; symbol: string; postalLabel: string; flag: string; locale: string }> = {
  GB: { name: "United Kingdom", currency: "GBP", symbol: "£", postalLabel: "Postcode", flag: "UK", locale: "en-GB" },
  US: { name: "United States", currency: "USD", symbol: "$", postalLabel: "ZIP code", flag: "US", locale: "en-US" },
};

export function formatMoney(minor: number, currency: string): string {
  const locale = currency === "GBP" ? "en-GB" : "en-US";
  return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: minor % 100 === 0 ? 0 : 2 }).format(minor / 100);
}

export function isCountry(v: unknown): v is Country { return v === "GB" || v === "US"; }
