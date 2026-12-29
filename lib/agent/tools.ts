import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { findEmployees, readEmployee } from "../db/employee-record";
import { longDate } from "../today";
import { describePay } from "../pay";
import { databaseCode } from "../postgres/errors";
import { changesInput, detailNames, readChanges, type Changes } from "./changes";
import type { AgentUpdate } from "./chat";
import { isConfirmed, nameQuestion } from "./confirmations";
import { toOnboardingRecord, type OnboardingRecord } from "./missing-details";
import type { AgentRequest } from "./request";
import { saveChanges } from "./save-changes";
import { toolInput } from "./tool-input";

const MAX_MATCHES = 5;

type Report = (update: AgentUpdate) => void;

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
      inputSchema: toolInput(z.object({ search: z.string().max(200) })),
      execute: ({ search }) =>
        run(report, "Looking for the person", () => find(request, search)),
    }),
    read_employee_record: tool({
      description:
        "Read everything saved about one person: details, pay, what is still missing for a letter, and the accept-by date.",
      inputSchema: toolInput(z.object({ employeeId: z.string() })),
      execute: ({ employeeId }) =>
        run(report, "Checking the record", () => read(report, employeeId)),
    }),
    update_employee_record: tool({
      description:
        "Save details. Without an employeeId it creates a draft person, which needs a first and last name. With one it changes only the details given. Give only what the manager told you. It saves everything in the call, or refuses and saves nothing.",
      inputSchema: toolInput(updateInput),
      execute: (input) =>
        run(report, "Saving details", () => update(request, report, input)),
    }),
  };
}

/** Shows a step, and hides the database's own message if something breaks. */
async function run<Result>(
  report: Report,
  step: string,
  work: () => Promise<Result>,
): Promise<Result | { problem: string }> {
  report({ type: "step", text: `${step}…` });
  try {
    return await work();
  } catch (error) {
    process.stderr.write(`An agent tool failed (${databaseCode(error)}).\n`);
    return { problem: "The database didn't answer. Nothing was saved." };
  }
}

async function find(request: AgentRequest, search: string) {
  const words = search.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { problem: "Give a name or an email address." };

  const found = await findEmployees(words, MAX_MATCHES);
  // The agent may ask about someone it finds here, so the question counts as open.
  for (const { name } of found) isConfirmed(nameQuestion(name), request.id, false);
  if (found.length === 0) return { matches: [], note: "Nobody was found." };
  return {
    matches: found.slice(0, MAX_MATCHES),
    ...(found.length > MAX_MATCHES && { note: "There are more. Search more exactly." }),
  };
}

async function read(report: Report, employeeId: string) {
  const isId = z.uuid().safeParse(employeeId).success;
  const saved = isId ? await readEmployee(employeeId) : undefined;
  if (!saved) return { problem: "There is nobody with this ID. Use find_employee." };

  const record = toOnboardingRecord(saved);
  report({ type: "record", record });
  return describeRecord(record);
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
    return { refused: ["There is nobody with this ID. Use find_employee."] };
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
  const record = toOnboardingRecord(result.record);
  report({ type: "record", record });
  return {
    [result.created ? "created" : "changed"]: Object.keys(changes),
    record: describeRecord(record),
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
function describeRecord({ pay, startDate, acceptBy, ...record }: OnboardingRecord) {
  return {
    ...record,
    canBeChanged:
      record.status === "draft"
        ? "yes"
        : `No. Only a draft can be changed, and this person's status is ${record.status}. Tell the manager so, and don't offer to save anything.`,
    pay: pay && describePay(pay),
    startDate: startDate && longDate(startDate),
    acceptBy: acceptBy && longDate(acceptBy),
  };
}
