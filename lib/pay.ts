import type { Currency } from "./db/schema";

export type Pay = { amount: number; currency: Currency; per: "year" | "hour" };

const LAKH = 100_000;
const CRORE = 100 * LAKH;

/** Words pay in full, such as "INR 24,00,000 a year (24 lakh)" or "USD 95 an hour". */
export function describePay({ amount, currency, per }: Pay): string {
  const number = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  const period = per === "year" ? "a year" : "an hour";
  const short = currency === "INR" ? inLakhs(amount) : "";
  return `${currency} ${number} ${period}${short}`;
}

function inLakhs(amount: number): string {
  if (amount < LAKH) return "";
  const [size, name] = amount < CRORE ? [LAKH, "lakh"] : [CRORE, "crore"];
  return ` (${Number((amount / size).toFixed(4))} ${name})`;
}
