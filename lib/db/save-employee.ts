import "server-only";
import { eq } from "drizzle-orm";
import type { Pay } from "../pay";
import type { Transaction } from "./employee-record";
import {
  agentEvent,
  contractorDetail,
  employee,
  fullTimeDetail,
  type EngagedThrough,
} from "./schema";

type Details = Partial<
  Pick<
    typeof employee.$inferInsert,
    | "firstName"
    | "lastName"
    | "email"
    | "designation"
    | "employmentType"
    | "country"
    | "stateRegion"
    | "startDate"
  >
>;

type Engagement = {
  engagedThrough: EngagedThrough;
  parentCompanyName: string | null;
};

/** Adds a draft person and returns their ID. */
export async function addDraft(
  tx: Transaction,
  details: Details & { firstName: string; lastName: string },
): Promise<string> {
  const [{ id }] = await tx
    .insert(employee)
    .values({ ...details, status: "draft" })
    .returning({ id: employee.id });
  return id;
}

/** Saves only the details given. */
export async function saveDetails(tx: Transaction, id: string, details: Details) {
  if (Object.values(details).every((value) => value === undefined)) return;
  await tx.update(employee).set(details).where(eq(employee.id, id));
}

/** Removes any pay, because the old kind doesn't fit a new employment type. */
export async function removePay(tx: Transaction, employeeId: string) {
  await tx.delete(fullTimeDetail).where(eq(fullTimeDetail.employeeId, employeeId));
  await tx
    .delete(contractorDetail)
    .where(eq(contractorDetail.employeeId, employeeId));
}

export async function saveSalary(tx: Transaction, employeeId: string, pay: Pay) {
  const values = { annualSalary: pay.amount.toFixed(2), currency: pay.currency };
  await tx
    .insert(fullTimeDetail)
    .values({ employeeId, ...values })
    .onConflictDoUpdate({ target: fullTimeDetail.employeeId, set: values });
}

export async function saveContract(
  tx: Transaction,
  employeeId: string,
  pay: Pay,
  engagement: Engagement,
) {
  const values = {
    hourlyRate: pay.amount.toFixed(2),
    currency: pay.currency,
    ...engagement,
  };
  await tx
    .insert(contractorDetail)
    .values({ employeeId, ...values })
    .onConflictDoUpdate({ target: contractorDetail.employeeId, set: values });
}

/** Adds a line to the record of the agent's work. */
export async function addAgentEvent(
  tx: Transaction,
  event: Pick<
    typeof agentEvent.$inferInsert,
    "employeeId" | "letterId" | "kind" | "summary" | "decision" | "reason" | "contextUsed"
  >,
) {
  await tx.insert(agentEvent).values(event);
}
