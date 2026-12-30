import "server-only";
import { z } from "zod";
import { readEmployee, type EmployeeRecord } from "../db/employee-record";
import { findCurrentLetter } from "../db/letters";
import { toOnboardingRecord, type OnboardingRecord } from "./missing-details";
import type { AgentRequest } from "./request";
import { listActivity } from "../waiting/list-activity";
import type { Report } from "./run-tool";

export const NOBODY = "There is nobody with this ID. Use find_employee.";

export async function readById(id: string): Promise<EmployeeRecord | undefined> {
  return z.uuid().safeParse(id).success ? readEmployee(id) : undefined;
}

/** Puts a person's saved record on the card, and returns it with what our code works out. */
export async function showRecord(
  request: AgentRequest,
  report: Report,
  saved: EmployeeRecord,
): Promise<OnboardingRecord> {
  // From here on, only the standing instructions for this person count.
  request.person = saved;
  const record = toOnboardingRecord(saved, await findCurrentLetter(saved.id));
  report({ type: "record", record, activity: await listActivity(saved.id) });
  return record;
}
