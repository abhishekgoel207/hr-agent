import type { ChangeCard, LetterDetails } from "@/lib/waiting/waiting-card";

const MANY_ROUNDS = 3;

/** The exact letter and email that the button approves. */
export function LetterToApprove({ letter }: { letter: LetterDetails }) {
  const { versionNo, terms, template, policies, extraTerms, whatChanged, pleaseCheck, pdfLink, email } = letter;
  const facts: [string, string][] = [
    ...terms,
    ["Template", template],
    ...policies.map((policy): [string, string] => ["Added policy", policy]),
    ...extraTerms.map((term): [string, string] => ["Additional term", term]),
    ...(whatChanged ? [["What changed", whatChanged] as [string, string]] : []),
  ];
  return (
    <div className="mt-3 grid gap-4 lg:grid-cols-2">
      <div>
        <h3 className="font-medium">
          Letter, version {versionNo} ·{" "}
          <a href={pdfLink} target="_blank" rel="noreferrer" className="underline">Open PDF</a>
        </h3>
        <dl className="mt-2 space-y-1">
          {facts.map(([label, value], index) => (
            <div key={index} className="grid grid-cols-[8rem_1fr] gap-2">
              <dt className="text-gray-600">{label}</dt>
              <dd className="wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
        {pleaseCheck.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
            <p className="font-medium">Please check</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {pleaseCheck.map((point, index) => <li key={index} className="wrap-anywhere">{point}</li>)}
            </ul>
          </div>
        )}
      </div>
      <EmailText title="The email they get" to={email.to} subject={email.subject} body={email.body} />
    </div>
  );
}

type EmailTextProps = { title: string; to?: string; subject?: string; body: string };

export function EmailText({ title, to, subject, body }: EmailTextProps) {
  return (
    <div>
      <h3 className="font-medium">{title}</h3>
      <div className="mt-2 rounded-lg bg-gray-50 p-3 wrap-anywhere">
        {to && <p><span className="text-gray-600">To:</span> {to}</p>}
        {subject && <p><span className="text-gray-600">Subject:</span> {subject}</p>}
        <p className={`whitespace-pre-wrap ${to ? "mt-3" : ""}`}>{body}</p>
      </div>
    </div>
  );
}

/** What the candidate asked for, next to what they have now. */
export function ChangeRequests({ change }: { change: ChangeCard }) {
  const { requests, daysLeft, round, notPrepared, policies } = change;
  return (
    <div className="mt-3 space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left">
          <thead>
            <tr className="border-b border-gray-200 text-gray-600">
              {["Their words", "About", "Now", "Requested"].map((label) => <th key={label} className="py-2 pr-4 font-medium">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {requests.map(({ words, what, current, requested, reason, problem }, index) => (
              <tr key={index} className="border-b border-gray-200 align-top wrap-anywhere">
                <td className="py-2 pr-4">
                  “{words}”
                  {reason && <span className="block text-gray-600">Reason: {reason}</span>}
                </td>
                <td className="py-2 pr-4">{what}</td>
                <td className="py-2 pr-4">{current ?? "—"}</td>
                <td className="py-2 pr-4 font-medium">
                  {requested}
                  {problem && <span className="block font-normal text-red-700">Not in the new version: {problem}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {daysLeft !== null && <p>{daysLeft < 0 ? "The accept-by date has passed." : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left until the accept-by date.`}</p>}
      {round >= MANY_ROUNDS && <p className="font-medium">This is round {round} of changes. It may be time for a call.</p>}
      {notPrepared && <p className="text-red-700">There is no new version to approve. {notPrepared} You can decline, or suggest something else.</p>}
      {policies.length > 0 && (
        <details>
          <summary className="cursor-pointer">What the policies say about it</summary>
          {policies.map(({ policy, section, text }, index) => (
            <div key={index} className="mt-2 rounded-lg bg-gray-50 p-3 wrap-anywhere">
              <p className="font-medium">{policy}{section && `: ${section}`}</p>
              <p className="mt-1 whitespace-pre-wrap">{text}</p>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
