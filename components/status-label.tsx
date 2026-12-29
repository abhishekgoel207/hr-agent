import type { EmployeeStatus } from "@/lib/db/schema";

const colors = {
  gray: "bg-gray-100 text-gray-700",
  amber: "bg-amber-100 text-amber-800",
  green: "bg-green-100 text-green-800",
  red: "bg-red-100 text-red-800",
};

const labels: Record<
  EmployeeStatus,
  { text: string; color: keyof typeof colors }
> = {
  draft: { text: "Draft", color: "gray" },
  pending_approval: { text: "Pending approval", color: "amber" },
  offered: { text: "Offered", color: "amber" },
  change_requested: { text: "Change requested", color: "amber" },
  accepted: { text: "Accepted", color: "green" },
  declined: { text: "Declined", color: "red" },
  withdrawn: { text: "Withdrawn", color: "gray" },
  active: { text: "Active", color: "green" },
  notice_period: { text: "Notice period", color: "amber" },
  exited: { text: "Exited", color: "gray" },
};

export function StatusLabel({ status }: { status: EmployeeStatus }) {
  const { text, color } = labels[status];
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${colors[color]}`}
    >
      {text}
    </span>
  );
}
