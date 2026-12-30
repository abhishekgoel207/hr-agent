import type { OnboardingRecord } from "@/lib/agent/missing-details";
import {
  countryNames,
  employmentTypeNames,
  letterStatusNames,
} from "@/lib/friendly-names";
import { describePay } from "@/lib/pay";
import { longDate } from "@/lib/today";
import { LocalTime } from "./local-time";
import { StatusLabel } from "./status-label";

/** One person's saved details, as the database has them. Read-only. */
export function RecordCard({ record }: { record: OnboardingRecord }) {
  const { missing, acceptBy, status, letter } = record;

  return (
    <div className="rounded-lg border border-gray-200 p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-semibold wrap-anywhere">
          {record.firstName} {record.lastName}
        </h2>
        <StatusLabel status={status} />
      </div>
      <dl className="mt-3 space-y-2">
        {listDetails(record).map(([label, value]) => (
          <div key={label} className="grid grid-cols-[7rem_1fr] gap-2">
            <dt className="text-gray-600">{label}</dt>
            <dd className="wrap-anywhere">{value || "—"}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 border-t border-gray-200 pt-3">
        <h3 className="font-medium">Missing</h3>
        {missing.length === 0 ? (
          <p className="mt-1 text-gray-600">Nothing</p>
        ) : (
          <ul className="mt-1 list-disc pl-5">
            {missing.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        )}
      </div>
      {letter && (
        <div className="mt-3">
          <h3 className="font-medium">Letter</h3>
          <p className="mt-1">
            Version {letter.versionNo} ·{" "}
            {letterStatusNames[letter.status]} ·{" "}
            <a
              href={letter.link}
              target="_blank"
              rel="noreferrer"
              className="font-medium underline"
            >
              {letter.status === "draft" ? "Open draft" : letter.sentAt ? "Open the letter that was sent" : "Open PDF"}
            </a>
          </p>
          {letter.sentAt && <p className="mt-1">Sent on <LocalTime time={letter.sentAt} /></p>}
          {letter.policies.map((policy) => (
            <p key={policy} className="mt-1 wrap-anywhere text-gray-600">With {policy}</p>
          ))}
        </div>
      )}
      {acceptBy && (
        <div className="mt-3">
          <h3 className="font-medium">{letter?.sentAt ? "Reply by" : "Accept by"}</h3>
          <p className="mt-1">{longDate(acceptBy)}</p>
        </div>
      )}
    </div>
  );
}

function listDetails(record: OnboardingRecord): [string, string | null][] {
  const { employmentType, country, startDate, pay } = record;
  const details: [string, string | null][] = [
    ["Email", record.email],
    ["Designation", record.designation],
    ["Type", employmentType && employmentTypeNames[employmentType]],
    ["Country", country && countryNames[country]],
    ["State or region", record.stateRegion],
    ["Start date", startDate && longDate(startDate)],
    ["Pay", pay && describePay(pay)],
  ];
  return employmentType === "contractor"
    ? [...details, ["Engaged", describeEngagement(record)]]
    : details;
}

function describeEngagement({ engagedThrough, parentCompanyName }: OnboardingRecord) {
  if (engagedThrough === "independent") return "Independent";
  return parentCompanyName && `Through ${parentCompanyName}`;
}
