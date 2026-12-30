import type { Currency } from "../db/schema";

const small = [
  "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

type Unit = [size: number, name: string];

const units: Record<Currency, Unit[]> = {
  INR: [[1e7, "Crore"], [1e5, "Lakh"], [1e3, "Thousand"], [100, "Hundred"]],
  USD: [[1e9, "Billion"], [1e6, "Million"], [1e3, "Thousand"], [100, "Hundred"]],
};

/** Such as "Twenty-Four Lakh". Cents come after it, such as "Sixty and 50/100". */
export function amountInWords(amount: number, currency: Currency): string {
  const cents = Math.round((amount % 1) * 100);
  const words = inWords(Math.floor(amount), units[currency]);
  return cents > 0 ? `${words} and ${String(cents).padStart(2, "0")}/100` : words;
}

function inWords(number: number, sizes: Unit[]): string {
  if (number < 20) return small[number];
  const unit = sizes.find(([size]) => number >= size);
  if (!unit) {
    const rest = number % 10;
    return tens[Math.floor(number / 10)] + (rest ? `-${small[rest]}` : "");
  }
  const [size, name] = unit;
  const rest = number % size;
  return `${inWords(Math.floor(number / size), sizes)} ${name}${rest ? ` ${inWords(rest, sizes)}` : ""}`;
}
