import type { ActivityLine } from "@/lib/waiting/activity-line";
import { LocalTime } from "./local-time";

/** The latest things that happened with the person on the card. */
export function RecentActivity({ activity }: { activity: ActivityLine[] }) {
  return (
    <div className="mt-4 rounded-lg border border-gray-200 p-4 text-sm">
      <h2 className="font-semibold">Recent activity</h2>
      {activity.length === 0 && <p className="mt-2 text-gray-600">Nothing happened yet</p>}
      <ol className="mt-2 space-y-3">
        {activity.map(({ id, time, summary, details, threadLink }) => (
          <li key={id} className="wrap-anywhere">
            <p className="text-xs text-gray-600"><LocalTime time={time} /></p>
            <p className="font-medium">{summary}</p>
            {details.map((detail, index) => <p key={index} className="text-gray-600">{detail}</p>)}
            {threadLink && (
              <a href={threadLink} target="_blank" rel="noreferrer" className="underline">Open in the HR mailbox</a>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
