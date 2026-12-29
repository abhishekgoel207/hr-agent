"use server";

import { headers } from "next/headers";
import {
  createDocument,
  type DocumentResult,
} from "@/lib/composio/create-document";
import { sendEmail, type SendResult } from "@/lib/composio/send-email";
import {
  getSetting,
  letterSettings,
  missingSettings,
  sendingSettings,
  type SettingName,
} from "@/lib/composio/settings";
import { hasPassword } from "@/lib/shared-password";
import { testLetter } from "./test-letter";

export type TestEmailResult = SendResult & { time: string };
export type TestLetterResult = DocumentResult & { time: string };

/**
 * Sends one fixed message to TEST_EMAIL. It takes nothing from the page, so
 * neither the address nor the words can be changed.
 */
export async function sendTestEmail(): Promise<TestEmailResult> {
  const result = await checkThenSend();
  return { ...result, time: new Date().toISOString() };
}

/** Creates one fixed letter in the drafts folder. It takes nothing from the page either. */
export async function createTestLetter(): Promise<TestLetterResult> {
  const result = await checkThenCreate();
  return { ...result, time: new Date().toISOString() };
}

async function checkThenSend(): Promise<SendResult> {
  const reason = await findProblem(sendingSettings);
  if (reason) return { sent: false, reason };

  return sendEmail({
    to: getSetting("TEST_EMAIL"),
    subject: "Test email from HR Agent",
    text: "This is a test. If you can read it, HR Agent can send email from the HR mailbox.",
  });
}

async function checkThenCreate(): Promise<DocumentResult> {
  const reason = await findProblem(letterSettings);
  if (reason) return { created: false, reason };

  return createDocument({
    ...testLetter,
    folderId: getSetting("DRIVE_DRAFTS_FOLDER_ID"),
  });
}

/** Why a check can't run, or null when it can. */
async function findProblem(needed: SettingName[]): Promise<string | null> {
  // Next.js advises checking here too, and not relying on proxy.ts alone.
  if (!hasPassword(await headers())) {
    return "Reload the page and enter the password.";
  }

  const missing = missingSettings(needed);
  return missing.length > 0 ? `Missing settings: ${missing.join(", ")}.` : null;
}
