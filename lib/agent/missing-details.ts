import { acceptByDate } from "../business-days";
import type { EmployeeRecord } from "../db/employee-record";

/** A record plus what our code works out from it. The LLM never works these out itself. */
export type OnboardingRecord = EmployeeRecord & {
  missing: string[];
  acceptBy: string | null;
};

export function toOnboardingRecord(record: EmployeeRecord): OnboardingRecord {
  return {
    ...record,
    missing: listMissing(record),
    acceptBy: hasStarted(record) ? null : acceptBy(record),
  };
}

/** What a letter still needs. Names are always there, because nobody is added without them. */
function listMissing(record: EmployeeRecord): string[] {
  const needed: [string, unknown][] = [
    ["email", record.email],
    ["designation", record.designation],
    ["employment type", record.employmentType],
    ["country", record.country],
    ["state or region", record.stateRegion],
    ["start date", record.startDate],
    [payName(record), record.pay],
  ];
  if (record.employmentType === "contractor") {
    needed.push(["independent or through a parent company", record.engagedThrough]);
  }
  return needed.filter(([, value]) => !value).map(([name]) => name);
}

function payName({ employmentType }: EmployeeRecord): string {
  if (employmentType === "full_time") return "yearly salary with currency";
  if (employmentType === "contractor") return "hourly rate with currency";
  return "pay with currency";
}

function hasStarted({ status }: EmployeeRecord): boolean {
  return ["active", "notice_period", "exited"].includes(status);
}

function acceptBy({ startDate }: EmployeeRecord): string | null {
  return startDate && acceptByDate(startDate);
}
