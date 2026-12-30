import type { Pay } from "../pay";
import type { EmployeeRecord } from "./employee-record";

/** New terms that a candidate asked for. They stay on the letter's row until that version is approved. */
export type ProposedChanges = Partial<
  Pick<EmployeeRecord, "firstName" | "lastName" | "designation" | "stateRegion" | "startDate">
> & { pay?: Pay };

/** The record as it would be with the new terms. */
export function withChanges(record: EmployeeRecord, changes: ProposedChanges | null): EmployeeRecord {
  return { ...record, ...changes };
}
