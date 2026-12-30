import { acceptByDate } from "../business-days";
import type { EmployeeRecord } from "../db/employee-record";
import { describePolicy, type SavedLetter } from "../db/letters";
import type { Answer } from "../letters/answers";
import type { LetterStatus } from "../db/schema";
import { driveFileLink, googleDocLink } from "../links";

/** What the card and the agent show about a letter. */
type OnboardingLetter = {
  versionNo: number;
  status: LetterStatus;
  driveFileId: string;
  /** Opens the PDF once there is one, and the draft before that. */
  link: string;
  /** Only for the version that the candidate has. */
  sentAt: string | null;
  givenByManager: Answer[];
  pleaseCheck: string[];
  /** Policy text at the end of it. */
  policies: string[];
};

/** A record plus what our code works out from it. The LLM never works these out itself. */
export type OnboardingRecord = EmployeeRecord & {
  missing: string[];
  acceptBy: string | null;
  /** The newest version of their letter. */
  letter: OnboardingLetter | null;
};

export function toOnboardingRecord(
  record: EmployeeRecord,
  latest: SavedLetter | undefined,
): OnboardingRecord {
  return {
    ...record,
    letter: latest
      ? {
          versionNo: latest.versionNo,
          status: latest.status,
          driveFileId: latest.driveDraftFileId,
          link: readLink(latest),
          sentAt: latest.sentAt?.toISOString() ?? null,
          givenByManager: latest.terms.givenByManager,
          pleaseCheck: latest.terms.pleaseCheck,
          policies: latest.terms.policies?.map(describePolicy) ?? [],
        }
      : null,
    missing: listMissing(record),
    acceptBy: hasStarted(record) ? null : acceptBy(record),
  };
}

function readLink({ status, driveFinalFileId, drivePdfFileId, driveDraftFileId }: SavedLetter): string {
  const pdf = driveFinalFileId ?? drivePdfFileId;
  return pdf && status !== "draft" ? driveFileLink(pdf) : googleDocLink(driveDraftFileId);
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
