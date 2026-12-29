"use server";

import { headers } from "next/headers";
import { sendEmail, type SendResult } from "@/lib/composio/send-email";
import {
  getSetting,
  missingSettings,
  sendingSettings,
} from "@/lib/composio/settings";
import { hasPassword } from "@/lib/shared-password";

export type TestEmailResult = SendResult & { time: string };

/**
 * Sends one fixed message to TEST_EMAIL. It takes nothing from the page, so
 * neither the address nor the words can be changed.
 */
export async function sendTestEmail(): Promise<TestEmailResult> {
  const result = await checkThenSend();
  return { ...result, time: new Date().toISOString() };
}

async function checkThenSend(): Promise<SendResult> {
  // Next.js advises checking here too, and not relying on proxy.ts alone.
  if (!hasPassword(await headers())) {
    return { sent: false, reason: "Reload the page and enter the password." };
  }

  const missing = missingSettings(sendingSettings);
  if (missing.length > 0) {
    return { sent: false, reason: `Missing settings: ${missing.join(", ")}.` };
  }

  return sendEmail({
    to: getSetting("TEST_EMAIL"),
    subject: "Test email from HR Agent",
    text: "This is a test. If you can read it, HR Agent can send email from the HR mailbox.",
  });
}
