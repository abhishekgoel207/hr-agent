/** Where a value can come from, besides the manager's own answers. */

const dates = ["start_date", "accept_by_date", "letter_date"] as const;
const dateParts = ["", "_day", "_day_ordinal", "_month", "_year"] as const;

export type DateSource = `${(typeof dates)[number]}${(typeof dateParts)[number]}`;

export const dateSources = dates.flatMap((date) =>
  dateParts.map((part): DateSource => `${date}${part}`),
);

export const nameSources = ["candidate_name", "first_name", "last_name"] as const;

export const recordSources = [
  ...nameSources,
  "email",
  "designation",
  "employment_type",
  "pay",
  "pay_in_words",
  "pay_currency",
  "pay_period",
  "country",
  "state_region",
  "engaged_through",
  "parent_company_name",
  ...dateSources,
] as const;

export type RecordSource = (typeof recordSources)[number];

export function isRecordSource(source: string): source is RecordSource {
  return (recordSources as readonly string[]).includes(source);
}
