import "server-only";
import { acceptByDate } from "../business-days";
import type { EmployeeRecord } from "../db/employee-record";
import type { SavedLetter } from "../db/letters";
import { withChanges } from "../db/proposed-changes";
import { hasSameTerms } from "../letters/draft-letter";
import { readTerms } from "../letters/record-values";
import { whyNotRecipient } from "../outbound/recipients";
import { longDate, today } from "../today";

/** Reasons why a letter can't be approved, whether it is asked for or decided now. */
export function checkLetter(letter: SavedLetter, latest: SavedLetter | undefined, record: EmployeeRecord): string[] {
  const agreed = withChanges(record, letter.proposedChanges);
  const reasons: string[] = [];
  if (latest?.id !== letter.id) reasons.push("There is a newer version of this letter.");
  if (!hasSameTerms(letter, readTerms(agreed))) {
    reasons.push("The person's details no longer match this letter. A new version is needed.");
  }
  if (!agreed.startDate) reasons.push("The start date is missing.");
  else if (acceptByDate(agreed.startDate) < today()) {
    reasons.push(`The accept-by date, ${longDate(acceptByDate(agreed.startDate))}, has already passed.`);
  }
  const problem = whyNotRecipient(record.email);
  if (problem) reasons.push(problem);
  return reasons;
}
