import type { CandidateEmail } from "../db/schema";
import type { EmployeeRecord } from "../db/employee-record";
import type { SavedLetter } from "../db/letters";
import { findAmounts } from "../instructions/check-instruction";
import { replySubject } from "../replies/keep-reply";
import type { ReplyTarget } from "../replies/reply-target";
import { describeChanges, wording, writeEmailBody } from "../replies/wording";
import { isAlreadyThere } from "../policies/take-policy";
import type { ChangeRequest } from "./change-request";

type NewVersion = {
  person: EmployeeRecord;
  sent: SavedLetter;
  next: SavedLetter;
  requests: ChangeRequest[];
  replyTo: ReplyTarget;
  /** Whether something they asked for isn't in the new version. */
  isRestDeclined: boolean;
};

/** The email that goes with a new version. It is worded by code, and never mentions pay or the manager's comments. */
export function writeNewVersionEmail({ person, sent, next, requests, replyTo, isRestDeclined }: NewVersion): CandidateEmail {
  const before = sent.terms.policies ?? [];
  const newPolicies = (next.terms.policies ?? []).filter((policy) => !isAlreadyThere(before, policy)).map(({ title }) => title);
  const extras = requests.filter(({ extraTerm }) => extraTerm !== null).map(({ what }) => (findAmounts(what).length > 0 ? "what you asked for" : what));
  const changes = [
    ...describeChanges(next.proposedChanges ?? {}, newPolicies),
    ...extras.map((what) => `We added a term at the end: ${what}.`),
  ];
  const { acceptBy } = next.terms.fromRecord;
  return {
    to: person.email ?? "",
    subject: replySubject(sent),
    body: writeEmailBody(next.proposedChanges?.firstName ?? person.firstName, [
      wording.newVersion(changes, acceptBy ?? ""),
      ...(isRestDeclined ? [wording.restStandsAsIs] : []),
    ]),
    inReplyTo: replyTo.messageIdHeader,
  };
}
