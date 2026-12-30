import { acceptByDate } from "../business-days";
import type { EmployeeRecord } from "../db/employee-record";
import { countryNames, employmentTypeNames, engagedThroughNames } from "../friendly-names";
import { describeAmount } from "../pay";
import { letterDate, today } from "../today";
import { amountInWords } from "./amount-in-words";
import type { DateSource, RecordSource } from "./sources";

/** What a letter can say about a person from their record, already worded. */
export type RecordValues = Record<RecordSource, string | null>;

/** Only the main ones: these are saved with a letter and shown as its terms. */
export type LetterTerms = {
  name: string;
  email: string | null;
  designation: string | null;
  employmentType: string | null;
  pay: string | null;
  payPeriod: string | null;
  country: string | null;
  state: string | null;
  startDate: string | null;
  acceptBy: string | null;
  engagedThrough: string | null;
  parentCompany: string | null;
};

export function readTerms(record: EmployeeRecord): LetterTerms {
  const { firstName, lastName, employmentType, country, pay, startDate } = record;
  return {
    name: `${firstName} ${lastName}`,
    email: record.email,
    designation: record.designation,
    employmentType: employmentType && employmentTypeNames[employmentType],
    pay: pay && describeAmount(pay),
    payPeriod: pay && pay.per,
    country: country && countryNames[country],
    state: record.stateRegion,
    startDate: startDate && letterDate(startDate),
    acceptBy: startDate && letterDate(acceptByDate(startDate)),
    engagedThrough: record.engagedThrough && engagedThroughNames[record.engagedThrough],
    parentCompany: record.parentCompanyName,
  };
}

/** Every value that a plan can take from the record, or from a date our code works out. */
export function listRecordValues(record: EmployeeRecord): RecordValues {
  const { firstName, lastName, pay, startDate } = record;
  const terms = readTerms(record);
  return {
    candidate_name: terms.name,
    first_name: firstName,
    last_name: lastName,
    email: terms.email,
    designation: terms.designation,
    employment_type: terms.employmentType,
    pay: terms.pay,
    pay_currency: pay && pay.currency,
    pay_in_words: pay && amountInWords(pay.amount, pay.currency),
    pay_period: terms.payPeriod,
    country: terms.country,
    state_region: terms.state,
    engaged_through: terms.engagedThrough,
    parent_company_name: terms.parentCompany,
    ...dateValues("start_date", startDate),
    ...dateValues("accept_by_date", startDate && acceptByDate(startDate)),
    ...dateValues("letter_date", today()),
  };
}

type DateName = "start_date" | "accept_by_date" | "letter_date";

/** A date in full and in parts, for templates such as "this ___ day of ______, 20__". */
function dateValues<Name extends DateName>(name: Name, date: string | null) {
  const [year, , day] = date?.split("-") ?? [];
  const dayNumber = day ? Number(day) : null;
  return {
    [name]: date && letterDate(date),
    [`${name}_day`]: dayNumber ? `${dayNumber}` : null,
    [`${name}_day_ordinal`]: dayNumber ? ordinal(dayNumber) : null,
    [`${name}_month`]: date && letterDate(date).split(" ")[0],
    [`${name}_year`]: year ?? null,
  } as Record<Extract<DateSource, `${Name}${string}`>, string | null>;
}

export function ordinal(day: number): string {
  const ending = day > 10 && day < 14 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${ending}`;
}
