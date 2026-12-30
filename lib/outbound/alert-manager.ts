import "server-only";
import { getSetting } from "../composio/settings";
import type { Transaction } from "../db/employee-record";
import { addOutbound } from "../db/outbound-emails";
import { findAmounts } from "../instructions/check-instruction";
import { deliver, type Delivery } from "./deliver";

type Alert = {
  employeeId: string;
  /** The same for the same news, so that a repeated try sends it once. */
  key: string;
  subject: string;
  lines: string[];
};

/** Emails the manager. It only gives news: nothing can be approved by answering it. */
export async function alertManager(alert: Alert): Promise<Delivery> {
  const { subject, lines } = alert;
  if (findAmounts([subject, ...lines].join("\n")).length > 0) {
    return { state: "failed", reason: "An alert can't contain pay." };
  }
  return deliver(await keepAlert(alert));
}

/** Keeps an alert that is sent later. */
export async function keepAlert({ employeeId, key, subject, lines }: Alert, tx?: Transaction): Promise<string> {
  const link = `${getSetting("APP_URL").replace(/\/$/, "")}/agent`;
  const body = [...lines, "", `Open the Agent page: ${link}`, "", "This is an automatic email. An answer to it isn't read, and can't approve anything."].join("\n");
  const email = { employeeId, key: `alert:${key}`, purpose: "alert" as const, subject, body, recipient: getSetting("MANAGER_EMAIL") };
  return addOutbound(email, tx);
}
