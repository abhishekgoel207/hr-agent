import "server-only";
import { readEmployee, type Transaction } from "./employee-record";
import type { ProposedChanges } from "./proposed-changes";
import { saveContract, saveDetails, saveSalary } from "./save-employee";

/** Puts approved new terms into the person's record. */
export async function applyChanges(tx: Transaction, employeeId: string, { pay, ...details }: ProposedChanges): Promise<void> {
  await saveDetails(tx, employeeId, details);
  if (!pay) return;
  const record = await readEmployee(employeeId, tx);
  if (record?.employmentType === "full_time") return saveSalary(tx, employeeId, pay);
  if (record?.employmentType === "contractor" && record.engagedThrough) {
    const { engagedThrough, parentCompanyName } = record;
    return saveContract(tx, employeeId, pay, { engagedThrough, parentCompanyName });
  }
  throw new Error("This pay doesn't fit the record.");
}
