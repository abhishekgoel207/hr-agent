import "server-only";
import { getDb } from "../db";
import {
  findSameName,
  isEmailTaken,
  lockEmployee,
  lockName,
  readEmployee,
  type EmployeeRecord,
  type Transaction,
} from "../db/employee-record";
import {
  addAgentEvent,
  addDraft,
  removePay,
  saveContract,
  saveDetails,
  saveSalary,
} from "../db/save-employee";
import { describePay } from "../pay";
import type { Changes } from "./changes";
import { checkChanges, mergePay } from "./check-changes";
import { closeQuestion, isConfirmed, nameQuestion } from "./confirmations";
import { hasRepeatedPay, type AgentRequest } from "./request";

export type SaveRequest = {
  employeeId?: string;
  changes: Changes;
  /** What the LLM says the manager confirmed. Checked before it counts. */
  differentPersonConfirmed: boolean;
  typeChangeConfirmed: boolean;
  decision?: { summary: string; reason: string };
};

export type SaveResult =
  | { saved: true; record: EmployeeRecord; created: boolean }
  | { saved: false; reasons: string[] };

/** Undoes everything in a save, and carries the reasons out of it. */
class Refusal extends Error {
  readonly reasons: string[];
  constructor(reasons: string[]) {
    super("The change was refused.");
    this.reasons = reasons;
  }
}

/** Checks a change and saves all of it, or refuses it and saves nothing. */
export async function saveChanges(
  request: AgentRequest,
  save: SaveRequest,
): Promise<SaveResult> {
  try {
    const result = await getDb().transaction((tx) => checkAndSave(tx, request, save));
    if (result.nameQuestion) closeQuestion(result.nameQuestion);
    if (result.typeQuestion) closeQuestion(result.typeQuestion);
    return { saved: true, record: result.record, created: result.created };
  } catch (error) {
    if (error instanceof Refusal) return { saved: false, reasons: error.reasons };
    if (isDuplicate(error)) {
      return { saved: false, reasons: ["That email belongs to someone else."] };
    }
    throw error;
  }
}

async function checkAndSave(tx: Transaction, request: AgentRequest, save: SaveRequest) {
  const { changes, employeeId } = save;
  const current = employeeId ? await readForChange(tx, employeeId) : null;

  const name = await checkName(tx, request, save, current);
  const type = checkTypeChange(request, save, current);
  const reasons = [
    ...checkChanges(current, changes),
    ...(await checkEmailOwner(tx, changes, employeeId)),
    ...name.reasons,
    ...type.reasons,
    ...checkRepeatedPay(request, changes, current),
  ];
  if (reasons.length > 0) throw new Refusal(reasons);

  const id = current ? current.id : await addDraft(tx, withNames(changes));
  if (current) await saveDetails(tx, id, personalDetails(changes));
  await savePayDetails(tx, id, current, changes);
  await recordEvents(tx, id, save, current === null, name.wasConfirmed);

  const record = await readEmployee(id, tx);
  if (!record) throw new Error("The saved person can't be read back.");
  return {
    record,
    created: current === null,
    nameQuestion: name.question,
    typeQuestion: type.question,
  };
}

async function readForChange(tx: Transaction, id: string): Promise<EmployeeRecord> {
  await lockEmployee(tx, id);
  const record = await readEmployee(id, tx);
  if (!record) throw new Refusal(["There is nobody with this ID. Use find_employee."]);
  if (record.status !== "draft") {
    throw new Refusal([
      record.status === "pending_approval"
        ? "Something about this person is waiting for the manager's button, so nothing can be changed now. Tell them to press Ask for changes, Decline or Suggest something else under Waiting for you first."
        : `This person's status is "${record.status}". Only a draft can be changed, so nothing about them can be changed here.`,
    ]);
  }
  return record;
}

/** Asks before two people with the same name are kept as two people. */
async function checkName(
  tx: Transaction,
  request: AgentRequest,
  { changes, employeeId, differentPersonConfirmed }: SaveRequest,
  current: EmployeeRecord | null,
) {
  const firstName = changes.firstName ?? current?.firstName;
  const lastName = changes.lastName ?? current?.lastName;
  const isNewName =
    firstName !== current?.firstName || lastName !== current?.lastName;
  if (!firstName || !lastName || !isNewName) return { reasons: [] };

  const fullName = `${firstName} ${lastName}`;
  await lockName(tx, fullName);
  const others = await findSameName(tx, { firstName, lastName }, employeeId);
  if (others.length === 0) return { reasons: [] };

  const question = nameQuestion(fullName);
  if (isConfirmed(question, request.id, differentPersonConfirmed)) {
    return { reasons: [], question, wasConfirmed: true };
  }
  const list = others
    .map(({ id, status, designation }) => `${id} (${status}, ${designation ?? "no designation"})`)
    .join("; ");
  return {
    reasons: [
      `Someone named ${fullName} already exists: ${list}. If the manager is only answering your question about that person, call this again with their employeeId. If the manager wants to onboard someone, stop and ask whether this is the same person. Set differentPersonConfirmed only after they answer that it is a different person.`,
    ],
  };
}

/** Asks before a new employment type replaces pay that is already saved. */
function checkTypeChange(
  request: AgentRequest,
  { changes, typeChangeConfirmed }: SaveRequest,
  current: EmployeeRecord | null,
): { reasons: string[]; question?: string } {
  const newType = changes.employmentType;
  if (!current?.pay || !newType || newType === current.employmentType) {
    return { reasons: [] };
  }
  const question = `type:${current.id}:${newType}`;
  if (isConfirmed(question, request.id, typeChangeConfirmed)) {
    return { reasons: [], question };
  }
  return {
    reasons: [
      `Changing the employment type removes the saved pay, ${describePay(current.pay)}. Stop and ask the manager first. Set typeChangeConfirmed only after they agree.`,
    ],
  };
}

function checkRepeatedPay(
  request: AgentRequest,
  { pay }: Changes,
  current: EmployeeRecord | null,
): string[] {
  if (!pay || pay.amount <= 0) return [];
  const isSame = current?.pay && describePay(current.pay) === describePay(pay);
  if (isSame || hasRepeatedPay(request, pay)) return [];
  return [
    `Pay is saved only after you have repeated it to the manager. Call this again now with everything else, without the pay fields, engagedThrough and parentCompanyName. Then, in your reply, write exactly "${describePay(pay)}" and say you will save it with their next message unless they correct it. If the manager didn't make the amount, currency and period clear, ask what they mean instead.`,
  ];
}

async function checkEmailOwner(
  tx: Transaction,
  { email }: Changes,
  employeeId?: string,
): Promise<string[]> {
  if (!email || !(await isEmailTaken(tx, email, employeeId))) return [];
  return ["That email belongs to someone else."];
}

async function savePayDetails(
  tx: Transaction,
  id: string,
  current: EmployeeRecord | null,
  changes: Changes,
) {
  const isNewType =
    changes.employmentType && changes.employmentType !== current?.employmentType;
  if (current?.pay && isNewType) await removePay(tx, id);
  if (!changes.pay && !changes.engagedThrough && !changes.parentCompanyName) return;

  const { employmentType, pay, engagedThrough, parentCompanyName } = mergePay(
    current,
    changes,
  );
  if (!pay) return;
  if (employmentType === "full_time") await saveSalary(tx, id, pay);
  if (employmentType === "contractor" && engagedThrough) {
    await saveContract(tx, id, pay, { engagedThrough, parentCompanyName });
  }
}

async function recordEvents(
  tx: Transaction,
  employeeId: string,
  { decision }: SaveRequest,
  isNew: boolean,
  isDifferentPerson = false,
) {
  if (isNew) {
    await addAgentEvent(tx, {
      employeeId,
      kind: "started",
      summary: "Onboarding started",
    });
  }
  if (isDifferentPerson || decision) {
    await addAgentEvent(tx, {
      employeeId,
      kind: "decision",
      summary: isDifferentPerson
        ? "Kept apart from someone with the same name"
        : "Decided while saving details",
      decision: decision?.summary ?? "They are different people.",
      reason: decision?.reason ?? "The manager confirmed it in the chat.",
    });
  }
}

function personalDetails(changes: Changes) {
  const { firstName, lastName, email, designation } = changes;
  const { employmentType, country, stateRegion, startDate } = changes;
  return {
    ...{ firstName, lastName, email, designation },
    ...{ employmentType, country, stateRegion, startDate },
  };
}

function withNames(changes: Changes) {
  const { firstName, lastName } = changes;
  if (!firstName || !lastName) throw new Error("The names were not checked.");
  return { ...personalDetails(changes), firstName, lastName };
}

/** The database's own check, in case two people save the same email at the same moment. */
function isDuplicate(error: unknown): boolean {
  const { cause } = (error ?? {}) as { cause?: { code?: string } };
  return cause?.code === "23505";
}
