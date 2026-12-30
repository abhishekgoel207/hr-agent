import "server-only";
import { findPolicy } from "../context/policies";
import { findTemplate } from "../context/templates";
import type { EmployeeRecord } from "../db/employee-record";
import { findLatestLetter, type SavedLetter } from "../db/letters";
import { withChanges } from "../db/proposed-changes";
import { draftLetter, type DraftRequest } from "../letters/draft-letter";
import { findPlaces } from "../letters/find-places";
import { openTemplate, whyNotFor, type OpenTemplate } from "../letters/open-template";
import type { Place } from "../letters/places";
import { openPolicy } from "../policies/open-policy";
import { isAlreadyThere, takeAgain, takePolicy, type LetterPolicies, type TakenPolicy } from "../policies/take-policy";
import { joinChanges, type ChangeRequest } from "./change-request";

export type Prepared = { ok: true; letter: SavedLetter } | { ok: false; reason: string };

/** Drafts a new version of the letter that the candidate has, with everything that can be put into it. */
export async function prepareVersion(person: EmployeeRecord, sent: SavedLetter, requests: ChangeRequest[]): Promise<Prepared> {
  const usable = requests.filter(({ problem }) => problem === null);
  if (usable.length === 0) return no(requests.map(({ problem }) => problem).join(" "));
  const proposedChanges = joinChanges(usable);

  const template = await findTemplate(sent.templateUsed.documentId);
  if (!template) return no("The template of this letter is no longer here.");
  const notFor = whyNotFor(template, withChanges(person, proposedChanges));
  if (notFor) return no(notFor);
  const [opened, policies] = await Promise.all([openTemplate(template), collectPolicies(person, sent, usable)]);
  if (!opened.ok) return no(opened.reason);
  if (!policies.ok) return no(policies.reason);
  const places = await findSamePlaces(opened, sent);
  if (!places) return no("The template was edited, and the agent couldn't work out what to fill in.");

  const request: DraftRequest = {
    ...{ opened, places, policies, proposedChanges, answers: sent.terms.givenByManager },
    extraTerms: [...(sent.terms.extraTerms ?? []), ...usable.flatMap(({ extraTerm }) => extraTerm ?? [])],
    whyChosen: "The same template as the version that was sent",
    changeSummary: `The candidate asked for: ${usable.map(({ what }) => what).join(", ")}`,
    fixesLastDraft: false,
    isSecondTry: false,
    onStep: () => {},
  };
  const first = await draftLetter(person, request);
  // The places were right for the last version, so the mistakes go to the manager.
  const result = "mistakes" in first ? await draftLetter(person, { ...request, isSecondTry: true }) : first;
  if (!result.ok) return no("reasons" in result ? result.reasons.join(" ") : "The letter couldn't be filled in.");
  const letter = await findLatestLetter(person.id);
  return letter?.versionNo === result.draft.versionNo ? { ok: true, letter } : no("Another version was drafted at the same moment.");
}

async function findSamePlaces({ template, current, letter }: OpenTemplate, { templateUsed, terms }: SavedLetter): Promise<Place[] | null> {
  const isSameFile = templateUsed.documentId === template.id && templateUsed.fingerprint === current.fingerprint;
  if (isSameFile && terms.places) return terms.places;
  const found = await findPlaces(letter.paragraphs, terms.givenByManager.map(({ name }) => name));
  return found.ok ? found.data : null;
}

/** The policy text that is already in the letter, and the whole text of each new policy. */
async function collectPolicies(
  { country }: EmployeeRecord,
  { terms }: SavedLetter,
  requests: ChangeRequest[],
): Promise<({ ok: true } & LetterPolicies) | { ok: false; reason: string }> {
  const before = terms.policies ?? [];
  const wanted = await Promise.all(
    requests.flatMap(({ policyId }) => (policyId ? [policyId] : [])).map(async (id): Promise<TakenPolicy> => {
      const policy = await findPolicy(id);
      if (!policy) return { ok: false, reasons: ["This policy is no longer here."] };
      const opened = await openPolicy(policy, country);
      return opened.ok ? takePolicy(opened) : { ok: false, reasons: [opened.reason] };
    }),
  );
  const titles = wanted.flatMap((one) => (one.ok ? [one.added.title.toLowerCase()] : []));
  const kept = await Promise.all(
    before.filter(({ title }) => !titles.includes(title.toLowerCase())).map((added) => takeAgain(added, country)),
  );
  const all = [...kept, ...wanted];
  const reasons = all.flatMap((one) => (one.ok ? [] : one.reasons));
  if (reasons.length > 0) return { ok: false, reason: reasons.join(" ") };
  const good = all.filter((one) => one.ok);
  const added = good.map((one) => one.added);
  return { ok: true, texts: good.map(({ text }) => text), added, isNew: added.filter((one) => !isAlreadyThere(before, one)) };
}

function no(reason: string): Prepared {
  return { ok: false, reason };
}
