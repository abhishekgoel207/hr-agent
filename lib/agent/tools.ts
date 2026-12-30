import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { findChangeComment } from "../db/actions";
import { findLatestLetter } from "../db/letters";
import { findEmployees } from "../db/employee-record";
import { longDate } from "../today";
import { describePay } from "../pay";
import { approvalQuestion, createApprovalTools } from "./approval-tools";
import { changesInput, detailNames, readChanges, type Changes } from "./changes";
import { draftQuestion, isConfirmed, nameQuestion } from "./confirmations";
import { createInstructionTools } from "./instruction-tools";
import { createLetterTools } from "./letter-tools";
import type { OnboardingRecord } from "./missing-details";
import { createPolicyTools } from "./policy-tools";
import type { AgentRequest } from "./request";
import { runTool, type Report } from "./run-tool";
import { saveChanges } from "./save-changes";
import { NOBODY, readById, showRecord } from "./show-record";
import { toolInput } from "./tool-input";

const MAX_MATCHES = 5;

const updateInput = changesInput.extend({
  employeeId: z
    .string()
    .optional()
    .describe("The person's ID. Leave it out only to create a person."),
  differentPersonConfirmed: z
    .boolean()
    .optional()
    .describe("True only after the manager answered that this is not the existing person with the same name."),
  typeChangeConfirmed: z
    .boolean()
    .optional()
    .describe("True only after the manager agreed to replace the saved pay."),
  decision: z
    .string()
    .max(500)
    .optional()
    .describe("Only for a judgement worth explaining later, such as that two records are different people. Never for routine saves or an ordinary new person. Never mention pay."),
  decisionReason: z.string().max(1000).optional().describe("Why, whenever you give a decision."),
});
type UpdateInput = z.infer<typeof updateInput>;

/** Everything the agent can do. A tool that isn't here can't be used, whatever the skill says. */
export function createTools(request: AgentRequest, report: Report) {
  return {
    find_employee: tool({
      description: `Search people by name or email. Returns the ID, name, status and designation of up to ${MAX_MATCHES} matches.`,
      inputSchema: toolInput(z.object({ search: z.string().max(200).optional().describe("Leave it out when the message is about nobody in particular.") })),
      execute: ({ search = "" }) =>
        runTool(report, "Looking for the person", () => find(request, search)),
    }),
    read_employee_record: tool({
      description:
        "Read everything saved about one person: details, pay, what is still missing for a letter, and the accept-by date.",
      inputSchema: toolInput(z.object({ employeeId: z.string() })),
      execute: ({ employeeId }) =>
        runTool(report, "Checking the record", () => read(request, report, employeeId)),
    }),
    update_employee_record: tool({
      description:
        "Save details. Without an employeeId it creates a draft person, which needs a first and last name. With one it changes only the details given. Give only what the manager told you. It saves everything in the call, or refuses and saves nothing.",
      inputSchema: toolInput(updateInput),
      execute: (input) =>
        runTool(report, "Saving details", () => update(request, report, input)),
    }),
    ...createLetterTools(request, report),
    ...createApprovalTools(request, report),
    ...createPolicyTools(request, report),
    ...createInstructionTools(request, report),
  };
}

async function find(request: AgentRequest, search: string) {
  const words = search.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { matches: [], note: "No name was given, so nobody was looked up." };

  const found = await findEmployees(words, MAX_MATCHES);
  // The agent may ask about someone it finds here, so the question counts as open.
  for (const { name } of found) isConfirmed(nameQuestion(name), request.id, false);
  if (found.length === 0) return { matches: [], note: "Nobody was found." };
  return {
    matches: found.slice(0, MAX_MATCHES),
    ...(found.length > MAX_MATCHES && { note: "There are more. Search more exactly." }),
  };
}

async function read(request: AgentRequest, report: Report, employeeId: string) {
  const saved = await readById(employeeId);
  if (!saved) return { problem: NOBODY };
  const record = await showRecord(request, report, saved);
  const latest = await findLatestLetter(saved.id);
  const isDraft = latest?.status === "draft" && saved.status === "draft";
  // The agent now offers to ask for approval, so that question counts as open.
  if (isDraft) isConfirmed(approvalQuestion(latest.id), request.id, false);
  const comment = isDraft ? await findChangeComment(latest.id) : null;
  return {
    ...describeRecord(record),
    ...(comment && { managerAskedForChanges: `About version ${latest?.versionNo}: ${comment}` }),
  };
}

function canDraft({ missing, status }: OnboardingRecord): boolean {
  return missing.length === 0 && status === "draft";
}

async function update(request: AgentRequest, report: Report, input: UpdateInput) {
  const {
    employeeId,
    differentPersonConfirmed = false,
    typeChangeConfirmed = false,
    decision,
    decisionReason,
    ...details
  } = input;
  if (employeeId && !z.uuid().safeParse(employeeId).success) {
    return { refused: [NOBODY] };
  }
  const changes = readChanges(details);
  if ("problem" in changes) return { refused: [changes.problem] };
  if (Object.keys(changes).length === 0) {
    return { refused: ["The call had no details to save. Send them as fields next to employeeId."] };
  }

  const result = await saveChanges(request, {
    employeeId,
    changes,
    differentPersonConfirmed,
    typeChangeConfirmed,
    decision: decision && decisionReason ? { summary: decision, reason: decisionReason } : undefined,
  });
  if (!result.saved) return { refused: result.reasons, saved: "nothing" };

  const name = `${result.record.firstName} ${result.record.lastName}`;
  request.saved.push(describeSave(name, result.created, changes));
  const record = await showRecord(request, report, result.record);
  const latest = await findLatestLetter(result.record.id);
  if (latest && canDraft(record)) {
    // The agent now offers a new version with the same template, so that question counts as open.
    isConfirmed(draftQuestion(result.record, latest.templateUsed.documentId), request.id, false);
  }
  return {
    [result.created ? "created" : "changed"]: Object.keys(changes),
    record: describeRecord(record),
    ...(canDraft(record) && {
      next: record.letter
        ? "Offer to draft a new version of the letter, if these details changed since the last one."
        : "Use list_templates and read_template to choose a template. Then tell the manager which one and why, ask for everything it needs that you don't have, and ask them to go ahead.",
    }),
    ...(record.missing.length > 0 && {
      next: "Has the manager already given any of the missing details in this chat? Save those now, following the rule for pay. Ask only for the rest.",
    }),
  };
}

/** Such as "Priya Nair: email, pay". */
function describeSave(name: string, created: boolean, changes: Changes): string {
  const details = Object.keys(changes)
    .filter((key) => !created || !["firstName", "lastName"].includes(key))
    .map((key) => detailNames[key as keyof Changes]);
  return `${name}: ${[...(created ? ["new draft"] : []), ...details].join(", ")}`;
}

/** The record as the LLM sees it, with pay and dates already in words. */
function describeRecord({ pay, startDate, acceptBy, letter, ...record }: OnboardingRecord) {
  return {
    ...record,
    letter: letter && {
      version: letter.versionNo,
      status: letter.status,
      link: letter.link,
      givenByManager: letter.givenByManager,
      policyText: letter.policies,
      pleaseCheck: letter.pleaseCheck,
    },
    canBeChanged:
      record.status === "draft"
        ? "yes"
        : record.status === "pending_approval"
          ? "No. A request is waiting for the manager's button. Tell them to press Ask for changes, Decline or Suggest something else under Waiting for you first."
          : `No. Only a draft can be changed, and this person's status is ${record.status}. Tell the manager so, and don't offer to save anything.`,
    pay: pay && describePay(pay),
    startDate: startDate && longDate(startDate),
    acceptBy: acceptBy && longDate(acceptBy),
  };
}
