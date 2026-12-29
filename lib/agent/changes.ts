import { z } from "zod";
import { country, currency, employmentType, engagedThrough } from "../db/schema";
import type { Pay } from "../pay";

const text = (meaning: string) =>
  z.string().trim().max(200).optional().describe(meaning);

/** The details the agent can save. The LLM sees these descriptions. */
export const changesInput = z.object({
  firstName: text("First name"),
  lastName: text("Last name"),
  email: text("The candidate's email address"),
  designation: text("Job title. Never \"Contractor\": that is the employment type."),
  employmentType: z.enum(employmentType.enumValues).optional(),
  country: z.enum(country.enumValues).optional(),
  stateRegion: text("State or region, such as Maharashtra or Texas. Not a city."),
  startDate: text("Start date as YYYY-MM-DD"),
  payAmount: z
    .number()
    .optional()
    .describe("The full number: 24 lakh is 2400000. Always with payCurrency and payPeriod."),
  payCurrency: z.enum(currency.enumValues).optional(),
  payPeriod: z.enum(["year", "hour"]).optional(),
  engagedThrough: z
    .enum(engagedThrough.enumValues)
    .optional()
    .describe("Contractors only. Save it in the same call as their pay."),
  parentCompanyName: text("Only for a contractor through a parent company"),
});

type Input = z.infer<typeof changesInput>;

/** Only the details that were really given. */
export type Changes = Omit<Input, "payAmount" | "payCurrency" | "payPeriod"> & {
  pay?: Pay;
};

/** Tidies what the LLM sent. Returns a reason when pay is only half given. */
export function readChanges(input: Input): Changes | { problem: string } {
  const { payAmount, payCurrency, payPeriod, ...details } = input;
  const changes: Changes = Object.fromEntries(
    Object.entries(details)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => [name, value.replace(/\s+/g, " ")]),
  );
  if (changes.email) changes.email = changes.email.toLowerCase();

  const payParts = [payAmount, payCurrency, payPeriod];
  if (payParts.every((part) => part === undefined)) return changes;
  if (payAmount === undefined || !payCurrency || !payPeriod) {
    return { problem: "Pay needs payAmount, payCurrency and payPeriod together." };
  }
  return { ...changes, pay: { amount: payAmount, currency: payCurrency, per: payPeriod } };
}

/** How saved details are worded on the page. */
export const detailNames: Record<keyof Changes, string> = {
  firstName: "first name",
  lastName: "last name",
  email: "email",
  designation: "designation",
  employmentType: "employment type",
  country: "country",
  stateRegion: "state or region",
  startDate: "start date",
  pay: "pay",
  engagedThrough: "how they are engaged",
  parentCompanyName: "company name",
};
