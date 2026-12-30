import { describeAmount } from "../pay";
import type { ProposedChanges } from "../db/proposed-changes";
import { letterDate } from "../today";

/** Fixed sentences for the emails that need no thinking. The LLM never writes these. */

const SIGN_OFF = "Kind regards,\nHR";

export function writeEmailBody(firstName: string, paragraphs: string[]): string {
  return [`Dear ${firstName},`, ...paragraphs, SIGN_OFF].join("\n\n");
}

export const wording = {
  accepted: (startDate: string) =>
    `Thank you for accepting. We're delighted that you're joining us, and we look forward to seeing you on ${startDate}.`,
  acceptedPlain: "Thank you for accepting. We're delighted that you're joining us.",
  lateYes: "Thank you for your answer. We're checking the next step, and will write to you soon.",
  declined: "Thank you for letting us know, and for the time you took. We respect your decision and wish you all the best.\n\nIf you'd like to tell us the reason, we'd be glad to learn from it, but you don't need to.",
  checking: "Thank you for telling us. We're checking this, and will get back to you soon.",
  checkingRest: "We're checking the other points you raised, and will get back to you soon.",
  takeTime: (acceptBy: string) => `Of course, please take the time you need. We'd just like to have your answer by ${acceptBy}.`,
  dateAgreed: (date: string) => `Of course, ${date} works for us. We look forward to your answer by then.`,
  dateTooLate: (acceptBy: string) => `We understand that you'd like some time. The latest we can wait for your answer is ${acceptBy}, so that everything is ready for your start.`,
  sayAccept: 'If you accept the letter as it is, please reply "I accept".',
  confirmLatest: 'Thank you. We sent you a newer version of your letter, which replaces the earlier one. If you accept the latest version, please reply "I accept".',
  confirmWithout: 'Thank you. We\'re still looking at what you asked for. If you\'d like to accept the letter you already have, without that change, please reply "I accept the letter as it is, without the change".',
  standsAsIs: (acceptBy: string) =>
    `Thank you for your patience. We looked at your request carefully. We can't change this, and the offer stands as it is.\n\nWe'd still be very happy to have you with us. Please let us know by ${acceptBy}. To accept, reply "I accept".`,
  restStandsAsIs: "We also looked carefully at the other changes you asked for. We can't make those, and the rest of the offer stands as it is.",
  newVersion: (changes: string[], acceptBy: string) =>
    [
      "Thank you for your message. We've attached a new version of your joining letter. It replaces the earlier one.",
      `What changed:\n${changes.map((change) => `- ${change}`).join("\n")}`,
      `Please read it, and ask us anything you like. We'd like to have your answer by ${acceptBy}. To accept, reply "I accept".`,
    ].join("\n\n"),
};

/** What a new version changes, for the candidate. Pay is named, but the amount is only in the letter. */
export function describeChanges(changes: ProposedChanges, policies: string[]): string[] {
  const { firstName, lastName, pay, startDate, designation, stateRegion } = changes;
  return [
    ...(firstName || lastName ? ["We corrected the spelling of your name."] : []),
    ...(pay ? ["Your pay is updated. The new amount is in the letter."] : []),
    ...(startDate ? [`Your start date is now ${letterDate(startDate)}.`] : []),
    ...(designation ? [`Your role is now ${designation}.`] : []),
    ...(stateRegion ? [`Your state is now ${stateRegion}.`] : []),
    ...policies.map((title) => `We added the text of our policy “${title.replace(/^\d+\s+/, "")}” at the end.`),
  ];
}

/** The same for the manager, with amounts. */
export function describeForManager({ pay, startDate, designation, stateRegion, firstName, lastName }: ProposedChanges): string[] {
  return [
    ...(pay ? [`Pay: ${describeAmount(pay)}`] : []),
    ...(startDate ? [`Start date: ${letterDate(startDate)}`] : []),
    ...(designation ? [`Role: ${designation}`] : []),
    ...(stateRegion ? [`State: ${stateRegion}`] : []),
    ...(firstName || lastName ? [`Name: ${[firstName, lastName].filter(Boolean).join(" ")}`] : []),
  ];
}
