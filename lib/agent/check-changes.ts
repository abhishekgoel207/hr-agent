import { z } from "zod";
import { acceptByDate } from "../business-days";
import type { EmployeeRecord } from "../db/employee-record";
import { longDate, today } from "../today";
import type { Changes } from "./changes";

const currencyFor = { IN: "INR", US: "USD" } as const;
const periodFor = { full_time: "year", contractor: "hour" } as const;

/** The largest amount that the database can hold. */
const MAX_AMOUNT = 999_999_999_999;

/** How the pay details would look after a change. */
export type PayDetails = Pick<
  EmployeeRecord,
  "employmentType" | "country" | "pay" | "engagedThrough" | "parentCompanyName"
>;

/** A new employment type drops the old pay, because it no longer fits. */
export function mergePay(record: EmployeeRecord | null, changes: Changes): PayDetails {
  const keepsType =
    !changes.employmentType || changes.employmentType === record?.employmentType;
  const old = keepsType ? record : null;
  const engagedThrough = changes.engagedThrough ?? old?.engagedThrough ?? null;

  return {
    employmentType: changes.employmentType ?? record?.employmentType ?? null,
    country: changes.country ?? record?.country ?? null,
    pay: changes.pay ?? old?.pay ?? null,
    engagedThrough,
    parentCompanyName:
      changes.parentCompanyName ??
      (engagedThrough === "parent_company" ? old?.parentCompanyName : null) ??
      null,
  };
}

/** Every reason to refuse a change that can be seen without the database. */
export function checkChanges(record: EmployeeRecord | null, changes: Changes): string[] {
  return [
    ...checkNames(record, changes),
    ...checkEmail(changes),
    ...checkStartDate(changes),
    ...checkAmount(changes),
    ...checkPay(mergePay(record, changes)),
  ];
}

function checkNames(record: EmployeeRecord | null, changes: Changes): string[] {
  if (record || (changes.firstName && changes.lastName)) return [];
  return ["A new person needs a first name and a last name."];
}

function checkEmail({ email }: Changes): string[] {
  if (!email || z.email().safeParse(email).success) return [];
  return ["The email address isn't valid."];
}

function checkStartDate({ startDate }: Changes): string[] {
  if (!startDate) return [];
  if (!z.iso.date().safeParse(startDate).success) {
    return ["The start date isn't a real date in the form YYYY-MM-DD."];
  }
  // Both are text with the year first, so they compare in date order.
  if (startDate < today()) return ["The start date is in the past."];

  const acceptBy = acceptByDate(startDate);
  if (acceptBy >= today()) return [];
  return [
    `The start date is too close. The candidate would have to accept by ${longDate(acceptBy)}, which has already passed.`,
  ];
}

function checkAmount({ pay }: Changes): string[] {
  if (!pay) return [];
  if (pay.amount <= 0) return ["Pay must be more than zero."];
  if (pay.amount > MAX_AMOUNT) return ["The pay is too large to be right."];
  if (Number(pay.amount.toFixed(2)) !== pay.amount) {
    return ["Pay can have at most two decimals."];
  }
  return [];
}

function checkPay(details: PayDetails): string[] {
  const { employmentType, country, pay, engagedThrough, parentCompanyName } = details;
  const reasons: string[] = [];

  if (pay && !employmentType) {
    reasons.push("Pay needs an employment type first: full-time or contractor.");
  }
  if (pay && employmentType && pay.per !== periodFor[employmentType]) {
    reasons.push(
      "The pay doesn't fit the employment type. Full-time needs a yearly salary, and a contractor needs an hourly rate.",
    );
  }
  if (pay && country && pay.currency !== currencyFor[country]) {
    reasons.push(
      `The currency doesn't match the country. People in ${country === "IN" ? "India are paid in INR" : "the United States are paid in USD"}.`,
    );
  }
  if ((engagedThrough || parentCompanyName) && employmentType !== "contractor") {
    reasons.push("Only a contractor can be independent or come through a parent company.");
  }
  if (engagedThrough === "parent_company" && !parentCompanyName) {
    reasons.push("A contractor through a parent company needs that company's name.");
  }
  if (parentCompanyName && engagedThrough !== "parent_company") {
    reasons.push("A company name only fits a contractor through a parent company.");
  }
  if (employmentType === "contractor" && Boolean(pay) !== Boolean(engagedThrough)) {
    reasons.push(
      "A contractor's hourly rate and whether they are independent or through a parent company can only be saved together. Leave both out until you have both.",
    );
  }
  return reasons;
}
