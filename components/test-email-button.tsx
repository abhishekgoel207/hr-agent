"use client";

import { sendTestEmail, type TestEmailResult } from "@/app/checks/actions";
import { CheckButton, type CheckResult } from "./check-button";

/** Sends the test email once per click. */
export function TestEmailButton() {
  return (
    <CheckButton label="Send test email" busyLabel="Sending…" run={runCheck} />
  );
}

async function runCheck(): Promise<CheckResult> {
  const result = await tryToSend();
  return {
    passed: result.sent,
    label: result.sent ? "Sent" : "Failed",
    time: result.time,
    details: result.sent ? `Message ID: ${result.messageId}` : result.reason,
  };
}

/** Also covers losing touch with the app itself, for example while it restarts. */
async function tryToSend(): Promise<TestEmailResult> {
  try {
    return await sendTestEmail();
  } catch {
    return {
      sent: false,
      reason:
        "The app didn't answer. The email may still have been sent, so check the HR mailbox's Sent folder before trying again.",
      time: new Date().toISOString(),
    };
  }
}
