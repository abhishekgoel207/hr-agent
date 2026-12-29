import type { EmployeeStatus } from "@/lib/db/schema";
import { ColorLabel, type LabelColor } from "./color-label";

const labels: Record<
  EmployeeStatus,
  { text: string; color: LabelColor }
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
  return <ColorLabel color={color}>{text}</ColorLabel>;
}
