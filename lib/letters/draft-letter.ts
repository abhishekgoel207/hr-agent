import "server-only";
import { createLetterFile } from "../composio/create-letter-file";
import { getFileInfo } from "../composio/drive-files";
import { GoogleError } from "../composio/errors";
import { getSetting } from "../composio/settings";
import { getDb } from "../db";
import { lockEmployee, readEmployee, type EmployeeRecord } from "../db/employee-record";
import {
  addLetter,
  findLatestLetter,
  type SavedLetter,
  type SavedTerms,
  type TemplateUsed,
} from "../db/letters";
import { withChanges, type ProposedChanges } from "../db/proposed-changes";
import { databaseCode } from "../postgres/errors";
import { addPolicyText, type PolicyText } from "../policies/add-policy-text";
import { describeNewer, type AddedPolicy } from "../policies/open-policy";
import { addExtraTerms } from "./add-extra-terms";
import type { Answer } from "./answers";
import { findBlanks, isBlank } from "./blanks";
import type { OpenTemplate } from "./open-template";
import type { Place } from "./places";
import { toEdits } from "./plan";
import { readTemplate } from "./read-template";
import { listRecordValues, readTerms } from "./record-values";
import { reviewLetter, type LetterProblem } from "./review-letter";
import { fillLetter, findHiddenContent } from "./word-letter";

export type DraftRequest = {
  opened: OpenTemplate;
  whyChosen: string;
  /** Every place in the template, and what fills it. */
  places: Place[];
  answers: Answer[];
  /** The policy text at the end, and which of it the last version didn't have. */
  policies: { texts: PolicyText[]; added: AddedPolicy[]; isNew: AddedPolicy[] };
  /** Terms at the end that no template or policy has. */
  extraTerms?: string[];
  /** New terms that count only once this version is approved. The record keeps the old ones. */
  proposedChanges?: ProposedChanges;
  changeSummary?: string;
  /** The last draft was filled in wrongly, so it can't be returned again. */
  fixesLastDraft: boolean;
  /** Mistakes were already sent back once, so any that are left go to the manager. */
  isSecondTry: boolean;
  onStep: (text: string) => void;
};

export type Draft = {
  versionNo: number;
  driveFileId: string;
  terms: SavedTerms;
  templateUsed: TemplateUsed;
  /** False when nothing had changed, so this is the draft from before. */
  isNew: boolean;
};

export type DraftResult =
  | { ok: true; draft: Draft }
  | { ok: false; reasons: string[] }
  /** Nothing was saved. The plan can be corrected once. */
  | { ok: false; mistakes: LetterProblem[] };

// Kept on globalThis so that a reload while you develop keeps it.
const shared = globalThis as typeof globalThis & { lettersInProgress?: Set<string> };

/** Drafts the next version of a person's letter, one at a time for each person. */
export async function draftLetter(
  record: EmployeeRecord,
  request: DraftRequest,
): Promise<DraftResult> {
  const inProgress = (shared.lettersInProgress ??= new Set());
  if (inProgress.has(record.id)) {
    return refuse("This person's letter is being drafted right now. Wait a moment.");
  }
  inProgress.add(record.id);
  try {
    return await draft(record, request);
  } finally {
    inProgress.delete(record.id);
  }
}

async function draft(saved: EmployeeRecord, request: DraftRequest): Promise<DraftResult> {
  const { opened, answers, policies, onStep, extraTerms = [], proposedChanges } = request;
  const record = withChanges(saved, proposedChanges ?? null);
  onStep("Filling in the letter…");
  const now = await readTemplate(opened.template);
  if (!now.ok) return refuse(now.reason);
  if (now.template.fingerprint !== opened.current.fingerprint) {
    return refuse("The template was edited after you read it. Read it again, then make a new plan.");
  }

  const latest = await findLatestLetter(record.id);
  if (latest && !request.fixesLastDraft && isUnchanged(latest, record, opened, answers, policies.added, extraTerms) && (await isInDrive(latest))) {
    return { ok: true, draft: toDraft(latest) };
  }

  const values = listRecordValues(record);
  const { edits, reasons } = toEdits(request.places, opened.letter.paragraphs, { record: values, answers });
  if (edits.length === 0 && reasons.length === 0) {
    reasons.push("There is nothing to fill in, so the letter would say nothing about this person.");
  }
  if (reasons.length > 0) return { ok: false, reasons };

  const filled = await fillLetter(opened.current.content, edits);
  const letterDate = values.letter_date ?? "";
  onStep("Reading the finished letter…");
  const review = await reviewLetter(filled, readTerms(record), answers, letterDate);
  const mistakes = review.ok ? review.data.problems.filter(({ kind }) => kind === "filling_mistake") : [];
  if (mistakes.length > 0 && !request.isSecondTry) return { ok: false, mistakes };

  const letter = await tryToAddPolicies(await addExtraTerms(filled, extraTerms), policies.texts);
  if (!letter) return refuse("The policy text couldn't be copied exactly, so no letter was saved. Tell the manager that this policy's Word file may have an unusual layout.");

  const terms: SavedTerms = {
    fromRecord: readTerms(record),
    givenByManager: answers,
    letterDate,
    places: request.places,
    policies: policies.added,
    ...(extraTerms.length > 0 && { extraTerms }),
    passedReview: review.ok && mistakes.length === 0,
    pleaseCheck: [
      ...(review.ok
        ? review.data.problems.map(({ problem }) => problem)
        : ["The automatic check of the finished letter didn't run, so read the whole letter yourself."]),
      ...describeEdit(latest, opened),
      ...describeFile(opened),
      ...describeLeft(request),
      ...(await describeNewer(policies.added)),
      ...describeLeftOut(policies.added),
      ...describePolicyBlanks(policies.texts),
    ],
  };
  onStep("Saving the letter in Google Drive…");
  const versionNo = (latest?.versionNo ?? 0) + 1;
  const file = await createLetterFile(
    `${terms.fromRecord.name} - ${opened.template.letterType} - Version ${versionNo}`,
    letter,
  );
  if (!file.created) return refuse(file.reason);

  const templateUsed = describeTemplate(request);
  const made = { versionNo, terms, templateUsed, driveFileId: file.fileId, isNew: true };
  return save(saved, made, latest ? request.changeSummary || "A new version was asked for" : null, policies.isNew, proposedChanges);
}

function describeTemplate({ opened: { template, current }, whyChosen }: DraftRequest): TemplateUsed {
  return {
    documentId: template.id,
    title: template.title,
    letterType: template.letterType,
    whyChosen,
    driveFileId: template.driveFileId,
    driveRevisionId: current.revisionId,
    lastEdited: current.lastEdited,
    fingerprint: current.fingerprint,
  };
}

function describeEdit(latest: SavedLetter | undefined, { template, current }: OpenTemplate): string[] {
  const wasEdited =
    latest?.templateUsed.documentId === template.id &&
    latest.templateUsed.fingerprint !== current.fingerprint;
  return wasEdited ? [`The template was edited since version ${latest.versionNo}, and this draft has its new wording.`] : [];
}

function describeFile({ letter }: OpenTemplate): string[] {
  const { hasComments, hasHighlights } = findHiddenContent(letter);
  return [
    ...(hasComments ? ["The template has comments, and the draft may show them too."] : []),
    ...(hasHighlights ? ["Some text in the template is highlighted, and it still is in the draft."] : []),
  ];
}

/** Lines to sign on, and anything the agent decided to keep, each with its reason. */
function describeLeft({ places, opened: { letter } }: DraftRequest): string[] {
  const left = places
    .filter(({ source }) => source === "leave")
    .map(({ paragraph, start, end, detail }) => ({
      text: letter.paragraphs[paragraph - 1].text.slice(start, end),
      detail: detail.replace(/\.$/, ""),
    }));
  const blanks = [...new Set(left.filter(({ text }) => isBlank(text)).map(({ detail }) => detail))];
  const kept = left.filter(({ text }) => text.trim() && !isBlank(text));
  return [
    ...(blanks.length > 0 ? [`Left blank on purpose: ${blanks.join("; ")}.`] : []),
    ...kept.map(({ text, detail }) => `Kept from the template: “${text}”. ${detail}.`),
  ];
}

/** Returns nothing if anything but the exact policy text would change. */
async function tryToAddPolicies(letter: Uint8Array<ArrayBuffer>, texts: PolicyText[]) {
  try {
    return await addPolicyText(letter, texts);
  } catch (error) {
    // The message is one of our own, or names an XML problem. It never holds policy text.
    process.stderr.write(`Couldn't add policy text (${error instanceof Error ? error.name : "unknown"}).\n`);
  }
}

/** Says it in code, so that a section can't go missing without the manager seeing it. */
function describeLeftOut(added: AddedPolicy[]): string[] {
  return added
    .filter(({ leftOut }) => leftOut.length > 0)
    .map(({ title, leftOut }) => `Only a part of the policy “${title}” is in this letter. Left out: ${leftOut.join("; ")}.`);
}

/** Policies are copied word for word, so a blank in one is still a blank in the letter. */
function describePolicyBlanks(texts: PolicyText[]): string[] {
  return texts.flatMap(({ title, sections }) => {
    const lines = sections.flatMap(({ blocks }) => blocks.flatMap((block) => block.lines));
    const blanks = lines.flatMap((line) => findBlanks(line).map(({ start, end }) => line.slice(start, end)));
    return blanks.length > 0
      ? [`The text of the policy “${title}” still has blanks, copied as they are: ${[...new Set(blanks)].join(", ")}.`]
      : [];
  });
}

/** Whether a new letter would say the same. The letter's own date doesn't count, because it changes every day. */
export function isUnchanged(
  latest: SavedLetter,
  record: EmployeeRecord,
  { template, current }: OpenTemplate,
  answers: Answer[],
  policies: AddedPolicy[],
  extraTerms: string[] = [],
): boolean {
  const now = readTerms(record);
  const listPolicies = (some: AddedPolicy[]) =>
    some.map(({ fingerprint, sections }) => [fingerprint, ...sections.map(({ number }) => number)].join()).sort().join("\n");
  const list = (some: Answer[]) => some.map(({ value }) => value).sort().join("\n");
  return (
    latest.status === "draft" &&
    latest.templateUsed.documentId === template.id &&
    latest.templateUsed.fingerprint === current.fingerprint &&
    hasSameTerms(latest, now) &&
    list(latest.terms.givenByManager) === list(answers) &&
    listPolicies(latest.terms.policies ?? []) === listPolicies(policies) &&
    (latest.terms.extraTerms ?? []).join("\n") === extraTerms.join("\n")
  );
}

export function hasSameTerms({ terms }: SavedLetter, now: SavedTerms["fromRecord"]): boolean {
  return Object.entries(now).every(
    ([name, value]) => terms.fromRecord[name as keyof typeof now] === value,
  );
}

/** Whether a draft can still be opened, so that nobody gets a dead link. */
async function isInDrive({ driveDraftFileId }: SavedLetter): Promise<boolean> {
  try {
    const accountId = getSetting("COMPOSIO_DRIVE_ACCOUNT_ID");
    return !(await getFileInfo(accountId, driveDraftFileId)).trashed;
  } catch (error) {
    if (error instanceof GoogleError && error.status === 404) return false;
    throw error;
  }
}

/** Saves the letter, unless the person's details changed while it was being made. */
async function save(
  record: EmployeeRecord,
  draft: Draft,
  changeSummary: string | null,
  newPolicies: AddedPolicy[],
  proposedChanges: ProposedChanges | undefined,
): Promise<DraftResult> {
  try {
    return await getDb().transaction(async (tx) => {
      await lockEmployee(tx, record.id);
      const now = await readEmployee(record.id, tx);
      if (JSON.stringify(now) !== JSON.stringify(record)) {
        return refuse("The details changed while the letter was being made, so it wasn't kept. Read the record and try again.");
      }
      const { versionNo, terms, templateUsed, driveFileId } = draft;
      await addLetter(tx, {
        ...{ employeeId: record.id, versionNo, terms, templateUsed, changeSummary, proposedChanges },
        driveDraftFileId: driveFileId,
      }, newPolicies);
      return { ok: true, draft };
    });
  } catch (error) {
    process.stderr.write(`Couldn't save a letter (${databaseCode(error)}).\n`);
    return refuse("The database didn't save the letter, so it doesn't count. An unused file may be left in the drafts folder.");
  }
}

function toDraft({ versionNo, driveDraftFileId, terms, templateUsed }: SavedLetter): Draft {
  return { versionNo, driveFileId: driveDraftFileId, terms, templateUsed, isNew: false };
}

function refuse(reason: string): { ok: false; reasons: string[] } {
  return { ok: false, reasons: [reason] };
}
