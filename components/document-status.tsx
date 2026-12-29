import type { IndexStatus } from "@/lib/context/schema";
import { ColorLabel, type LabelColor } from "./color-label";

const labels: Record<IndexStatus, { text: string; color: LabelColor }> = {
  not_needed: { text: "Not needed", color: "gray" },
  waiting: { text: "Waiting", color: "amber" },
  ready: { text: "Ready", color: "green" },
  failed: { text: "Failed", color: "red" },
};

type DocumentStatusProps = { status: IndexStatus; isActive: boolean };

/** A document's status, or "Replaced" once a newer version has taken over. */
export function DocumentStatus({ status, isActive }: DocumentStatusProps) {
  const wasInUse = status === "ready" || status === "not_needed";
  if (wasInUse && !isActive) return <ColorLabel color="gray">Replaced</ColorLabel>;

  const { text, color } = labels[status];
  return <ColorLabel color={color}>{text}</ColorLabel>;
}
