import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { getFileInfo } from "../composio/drive-files";
import { getSetting } from "../composio/settings";
import { findTemplate, listConfirmedTemplates, listTemplatesToConfirm, type Template } from "../context/templates";
import type { EmployeeRecord } from "../db/employee-record";
import { describePolicy, findLatestLetter, type SavedLetter } from "../db/letters";
import { documentCountryNames, employmentTypeNames } from "../friendly-names";
import { answerInput, findAnswer, readAnswers, type Answer } from "../letters/answers";
import { draftLetter, hasSameTerms, isUnchanged, type Draft } from "../letters/draft-letter";
import { findPlaces } from "../letters/find-places";
import { openTemplate, whyNotFor, type OpenTemplate } from "../letters/open-template";
import { describeNewer } from "../policies/open-policy";
import { correctPlaces, planEntry } from "../letters/plan";
import type { Place } from "../letters/places";
import { readTerms } from "../letters/record-values";
import { describeText, type Paragraph } from "../letters/word-letter";
import { googleDocLink } from "../links";
import { longDate, longMoment, today } from "../today";
import { draftQuestion, isConfirmed } from "./confirmations";
import { approvalQuestion } from "./approval-tools";
import { DRAFTING_TIME_LIMIT_MS, MAX_DRAFT_TRIES } from "./limits";
import { toOnboardingRecord } from "./missing-details";
import { chooseLetterPolicies } from "./policy-text";
import type { AgentRequest } from "./request";
import { runTool, type Report } from "./run-tool";
import { NOBODY, readById, showRecord } from "./show-record";
import { toolInput } from "./tool-input";

const NO_TEMPLATE = "There is no confirmed template with this ID. Use list_templates.";

const draftInput = z.object({
  employeeId: z.string(),
  templateId: z.string(),
  whyThisTemplate: z.string().min(1).max(500).describe("Why this template suits this person, in one or two plain sentences."),
  plan: z.array(planEntry).max(100).optional().describe("Only corrections to the places that read_template listed, or places it missed. All others are filled as listed."),
  answers: z.array(answerInput).max(60).optional().describe("Every detail that the manager gave in this chat for a place whose source is ask, under exactly the name in that place."),
  policyText: z
    .array(z.object({ policyId: z.string(), sections: z.array(z.string()).max(100).optional() }))
    .max(10)
    .optional()
    .describe("Only for policy text that the manager agreed to add, after propose_policy_text. Leave sections out for the whole policy. For a part of it, give the letter of every section that the letter should have. Policy text already in the letter stays by itself."),
  removePolicyIds: z.array(z.string()).max(10).optional().describe("Policies whose text the manager wants out of the letter."),
  whatChanged: z.string().max(500).optional().describe("What is different from the last version, in one short sentence. Never mention pay. Leave it out for the first version."),
  fixesLastDraft: z.boolean().optional().describe("True only when the manager said that the last draft was filled in wrongly."),
});
type DraftInput = z.infer<typeof draftInput>;

/** The tools for choosing, reading and filling letter templates. They don't depend on the type of letter. */
export function createLetterTools(request: AgentRequest, report: Report) {
  return {
    list_templates: tool({
      description:
        "List the confirmed letter templates: what each is for, when it was last edited, and whether it can be used for this person.",
      inputSchema: toolInput(z.object({ employeeId: z.string().optional() })),
      execute: ({ employeeId }) =>
        runTool(report, "Looking at the templates", () => listTemplates(employeeId)),
    }),
    read_template: tool({
      description:
        "Read the current text of one template from Google Drive, one numbered line for each paragraph, and a numbered list of every place to fill in, with what fills it. Read it before you ask the manager for missing details, and again before you draft.",
      inputSchema: toolInput(z.object({ templateId: z.string(), employeeId: z.string() })),
      execute: ({ templateId, employeeId }) =>
        runTool(report, "Reading the template", () =>
          readForPerson(request, report, templateId, employeeId),
        ),
    }),
    create_offer_letter: tool({
      description:
        "Draft a letter from a template that you read with read_template since the manager's last message. The app fills every place that read_template listed, with your corrections and the manager's answers, then checks the letter and saves it in Google Drive. Use it only after the manager told you to go ahead.",
      inputSchema: toolInput(draftInput),
      execute: (input) =>
        runTool(report, "Checking the plan", () => createLetter(request, report, input)),
    }),
  };
}

async function listTemplates(employeeId?: string) {
  const person = employeeId ? await readById(employeeId) : undefined;
  if (employeeId && !person) return { problem: NOBODY };

  const [templates, waiting] = await Promise.all([listConfirmedTemplates(), listTemplatesToConfirm()]);
  return {
    templates: await Promise.all(templates.map((template) => describeTemplate(template, person))),
    ...(waiting.length > 0 && {
      note: `${waiting.length} more can't be used until the manager checks them on the Knowledge page and presses "Looks right": ${waiting.map(({ title }) => title).join("; ")}.`,
    }),
  };
}

async function describeTemplate(template: Template, person?: EmployeeRecord) {
  const { id, title, letterType, country, state, employmentType, useWhen, detailsNeeded } = template;
  return {
    ...{ templateId: id, title, letterType, state, useWhen, detailsNeeded },
    country: documentCountryNames[country],
    employmentType: employmentType ? employmentTypeNames[employmentType] : "Either",
    lastEdited: await readLastEdited(template),
    ...(person && { canBeUsed: whyNotFor(template, person) ?? "yes" }),
  };
}

async function readLastEdited({ driveFileId }: Template): Promise<string> {
  try {
    const { trashed, modifiedTime } = await getFileInfo(getSetting("COMPOSIO_DRIVE_ACCOUNT_ID"), driveFileId);
    return trashed ? "deleted from Google Drive" : longMoment(modifiedTime);
  } catch {
    return "unknown, because Google Drive didn't answer";
  }
}

async function readForPerson(
  request: AgentRequest,
  report: Report,
  templateId: string,
  employeeId: string,
) {
  request.time.extendTo(DRAFTING_TIME_LIMIT_MS);
  const [template, person] = await Promise.all([findById(templateId), readById(employeeId)]);
  if (!person) return { problem: NOBODY };
  if (!template) return { problem: NO_TEMPLATE };
  const problem = whyNotFor(template, person);
  if (problem) return { problem };

  const opened = await openTemplate(template);
  if (!opened.ok) return { problem: opened.reason };
  report({ type: "step", text: "Working out what to fill in…" });
  const latest = await findLatestLetter(person.id);
  const savedAnswers = latest?.terms.givenByManager ?? [];
  const places = await listPlaces(opened, latest);
  if (!places.ok) return { problem: places.reason };
  request.templates.set(template.id, { ...opened, places: places.data });
  // The agent asks about drafting once nothing is missing, so the question counts as open.
  if (checkReady(person).length === 0) isConfirmed(draftQuestion(person, template.id), request.id, false);

  return {
    ...(opened.hasChanged && { templateChanged: "The template was edited since the last time you read it. Tell the manager." }),
    ...(latest && isUnchanged(latest, person, opened, savedAnswers, latest.terms.policies ?? []) && {
      nothingChanged: `Neither the details nor the template changed since version ${latest.versionNo}. Unless the manager gives a new detail, wants policy text added or removed, or says that the draft has a mistake, don't draft again: give them the link ${googleDocLink(latest.driveDraftFileId)}.`,
    }),
    ...describeStateGap(template, person),
    title: template.title,
    lastEdited: longMoment(opened.current.lastEdited),
    text: describeText(opened.letter),
    places: places.data.map((place, index) => describePlace(place, index, opened.letter.paragraphs)),
    askTheManagerFor: listQuestions(places.data, savedAnswers),
    answersFromEarlier: savedAnswers,
    ...(await describePolicies(latest)),
    notReady: checkReady(person),
  };
}

/** What was filled in where last time still holds while the file is the same. Otherwise the LLM reads it. */
async function listPlaces({ template, current, letter }: OpenTemplate, latest: SavedLetter | undefined) {
  const { places, givenByManager = [] } = latest?.terms ?? {};
  const isSameFile =
    latest?.templateUsed.documentId === template.id && latest.templateUsed.fingerprint === current.fingerprint;
  if (places && isSameFile) return { ok: true as const, data: places };
  return findPlaces(letter.paragraphs, givenByManager.map(({ name }) => name));
}

async function describePolicies(latest: SavedLetter | undefined) {
  const policies = latest?.terms.policies ?? [];
  if (policies.length === 0) return {};
  const newer = await describeNewer(policies);
  return {
    policyTextInLetter: policies.map((policy) => ({ policyId: policy.documentId, text: describePolicy(policy) })),
    ...(newer.length > 0 && { newerPolicies: `${newer.join(" ")} Tell the manager, and ask whether to use the new text.` }),
  };
}

function describePlace({ paragraph, start, end, source, detail }: Place, index: number, paragraphs: Paragraph[]) {
  const text = paragraphs[paragraph - 1].text.slice(start, end);
  return { place: index + 1, line: paragraph, text, source, detail };
}

/** What the template needs that is neither in the record nor answered before, each once. */
function listQuestions(places: Place[], answers: Answer[]): string[] {
  const names = places.filter(({ source }) => source === "ask").map(({ detail }) => detail);
  return [...new Set(names)].filter((name) => !findAnswer(answers, name));
}

function describeStateGap({ state }: Template, { stateRegion }: EmployeeRecord) {
  if (!state || state.toLowerCase() === stateRegion?.toLowerCase()) return {};
  return {
    otherState: `This template is for ${state}, and the person is in ${stateRegion ?? "an unknown state"}. Point this out when you ask the manager to go ahead.`,
  };
}

/** Drafts a letter once the manager has agreed to these terms and this template. */
async function createLetter(request: AgentRequest, report: Report, input: DraftInput) {
  request.time.extendTo(DRAFTING_TIME_LIMIT_MS);
  request.draftTries += 1;
  if (request.draftTries > MAX_DRAFT_TRIES) {
    return { refused: ["That was the last try for this message. Tell the manager in plain words what kept the letter from being drafted."] };
  }
  const [template, person] = await Promise.all([findById(input.templateId), readById(input.employeeId)]);
  if (!person) return { refused: [NOBODY] };
  if (!template) return { refused: [NO_TEMPLATE] };

  const notFor = whyNotFor(template, person);
  const reasons = [...checkReady(person), ...(notFor ? [notFor] : [])];
  if (reasons.length > 0) return { refused: reasons };
  const opened = request.templates.get(template.id);
  if (!opened) return { refused: ["Read this template with read_template first. Its text may have changed."] };
  if (!(await mayDraft(request, person, template.id))) {
    return {
      refused: [
        "The manager hasn't agreed to these terms with this template yet. In your reply, say which template you will use and why, summarize the terms, and ask them to go ahead. Draft it after they answer.",
      ],
    };
  }

  const latest = await findLatestLetter(person.id);
  const { answers, reasons: wrongAnswers } = readAnswers(
    input.answers ?? [],
    latest?.terms.givenByManager ?? [],
    request.messages,
  );
  const { places, reasons: wrongPlaces } = correctPlaces(
    opened.places,
    input.plan ?? [],
    opened.letter.paragraphs,
  );
  const policies = await chooseLetterPolicies(request, person, latest, {
    wanted: input.policyText ?? [],
    removed: input.removePolicyIds ?? [],
  });
  const wrong = [...wrongAnswers, ...wrongPlaces, ...(policies.ok ? [] : policies.reasons)];
  if (!policies.ok || wrong.length > 0) return { refused: wrong };

  const result = await draftLetter(person, {
    ...{ opened, answers, places, policies },
    whyChosen: input.whyThisTemplate,
    changeSummary: input.whatChanged,
    fixesLastDraft: input.fixesLastDraft ?? false,
    isSecondTry: request.hasCorrectedLetter,
    onStep: (text) => report({ type: "step", text }),
  });
  if ("mistakes" in result) {
    request.hasCorrectedLetter = true;
    report({ type: "step", text: "Correcting the letter…" });
    return {
      notSavedYet: "A second reader found mistakes. Call this again with the same answers and with corrections in the plan. If you think one isn't a mistake, or can't correct it, call this again without a correction for it: the manager will be told about it.",
      mistakes: result.mistakes.map(({ paragraph, problem }) => ({ paragraph, problem })),
    };
  }
  if (!result.ok) return { refused: result.reasons };
  await showRecord(request, report, person);
  return describeDraft(request, result.draft, (await findLatestLetter(person.id))?.id);
}

/** A new draft with the same terms and template was already agreed to when the last one was made. */
async function mayDraft(request: AgentRequest, person: EmployeeRecord, templateId: string): Promise<boolean> {
  const latest = await findLatestLetter(person.id);
  const wasAgreed =
    latest?.status === "draft" &&
    latest.templateUsed.documentId === templateId &&
    hasSameTerms(latest, readTerms(person));
  return wasAgreed || isConfirmed(draftQuestion(person, templateId), request.id, true);
}

function describeDraft(
  request: AgentRequest,
  { versionNo, isNew, terms, templateUsed, driveFileId }: Draft,
  letterId: string | undefined,
) {
  if (isNew) request.saved.push(`${terms.fromRecord.name}: letter version ${versionNo} (draft)`);
  request.pleaseCheck = terms.pleaseCheck;
  // The agent asks next whether it is ready for approval.
  if (letterId) isConfirmed(approvalQuestion(letterId), request.id, false);
  return {
    version: versionNo,
    ...(!isNew && { note: "Neither the details nor the template changed, so this is the draft from before." }),
    link: googleDocLink(driveFileId),
    terms: givenOnly(terms.fromRecord),
    givenByManager: terms.givenByManager,
    policyText: terms.policies?.map(describePolicy),
    template: { name: templateUsed.title, lastEdited: longMoment(templateUsed.lastEdited) },
    pleaseCheck: terms.pleaseCheck,
  };
}

function checkReady(record: EmployeeRecord): string[] {
  const { missing, acceptBy, status } = toOnboardingRecord(record, undefined);
  if (status === "pending_approval") {
    return ["This letter is waiting for the manager's button. They need to press Ask for changes under Waiting for you before a new version can be made."];
  }
  if (status !== "draft") {
    return [`This person's status is "${status}". A letter can only be drafted while it is "draft".`];
  }
  if (missing.length > 0) return [`These details are still missing: ${missing.join(", ")}.`];
  if (acceptBy && acceptBy < today()) {
    return [`The accept-by date, ${longDate(acceptBy)}, has already passed. The manager needs to choose a later start date.`];
  }
  return [];
}

async function findById(templateId: string): Promise<Template | undefined> {
  return z.uuid().safeParse(templateId).success ? findTemplate(templateId) : undefined;
}

function givenOnly(values: Record<string, string | null>) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value));
}
