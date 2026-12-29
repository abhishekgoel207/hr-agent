import type { ReceivedEmail } from "@/lib/db/received-emails";
import { LocalTime } from "./local-time";

const labels = ["Sender", "Subject", "Sent", "Received", "Delay (minutes)"];

export function ReceivedEmailTable({ emails }: { emails: ReceivedEmail[] }) {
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

function EmailRow({ email }: { email: ReceivedEmail }) {
  return (
    <tr className="border-b border-gray-200 align-top">
      <td className="min-w-40 py-3 pr-4 break-words">{email.sender}</td>
      <td className="min-w-40 py-3 pr-4 break-words">
        {email.subject || "(no subject)"}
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

function delayInMinutes({ sentAt, receivedAt }: ReceivedEmail): string {
  return ((receivedAt.getTime() - sentAt.getTime()) / 60_000).toFixed(1);
}
