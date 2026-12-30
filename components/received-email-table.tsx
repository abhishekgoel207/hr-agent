import type { InboundEmail } from "@/lib/db/inbound-emails";
import { LocalTime } from "./local-time";

const labels = ["Sender", "Result", "Sent", "Received", "Delay (minutes)"];

const stateNames = { waiting: "Waiting", working: "Being handled", done: "Handled", failed: "Failed" };

export function ReceivedEmailTable({ emails }: { emails: InboundEmail[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-gray-600">
            {labels.map((label) => (
              <th key={label} className="py-2 pr-4 font-medium whitespace-nowrap">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {emails.map((email) => (
            <EmailRow key={email.id} email={email} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmailRow({ email }: { email: InboundEmail }) {
  return (
    <tr className="border-b border-gray-200 align-top">
      <td className="min-w-40 py-3 pr-4 break-words">{email.sender}</td>
      <td className="min-w-40 py-3 pr-4 break-words">
        {email.outcome ?? stateNames[email.state]}
      </td>
      <td className="py-3 pr-4 whitespace-nowrap">
        <LocalTime time={email.sentAt.toISOString()} />
      </td>
      <td className="py-3 pr-4 whitespace-nowrap">
        <LocalTime time={email.receivedAt.toISOString()} />
      </td>
      <td className="py-3">{delayInMinutes(email)}</td>
    </tr>
  );
}

function delayInMinutes({ sentAt, receivedAt }: InboundEmail): string {
  return ((receivedAt.getTime() - sentAt.getTime()) / 60_000).toFixed(1);
}
