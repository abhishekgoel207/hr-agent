import { requireSetting } from "../settings";

export { missingSettings } from "../settings";

export type SettingName =
  | "APP_URL"
  | "COMPOSIO_API_KEY"
  | "COMPOSIO_USER_ID"
  | "COMPOSIO_GMAIL_ACCOUNT_ID"
  | "COMPOSIO_WEBHOOK_SECRET"
  | "COMPOSIO_TRIGGER_ID"
  | "COMPOSIO_DRIVE_ACCOUNT_ID"
  | "DRIVE_DRAFTS_FOLDER_ID"
  | "DRIVE_FINAL_FOLDER_ID"
  | "DRIVE_KNOWLEDGE_FOLDER_ID"
  | "DRIVE_TEMPLATES_FOLDER_ID"
  | "HR_MAILBOX_EMAIL"
  | "MANAGER_EMAIL"
  | "MANAGER_NAME"
  | "TEST_EMAIL"
  | "TEST_RECIPIENTS";

/** What the app needs to send the test email. */
export const sendingSettings: SettingName[] = [
  "COMPOSIO_API_KEY",
  "COMPOSIO_USER_ID",
  "COMPOSIO_GMAIL_ACCOUNT_ID",
  "HR_MAILBOX_EMAIL",
  "TEST_EMAIL",
];

/** What the app needs to accept news of a received email. */
export const receivingSettings: SettingName[] = [
  "COMPOSIO_API_KEY",
  "COMPOSIO_USER_ID",
  "COMPOSIO_GMAIL_ACCOUNT_ID",
  "HR_MAILBOX_EMAIL",
  "COMPOSIO_WEBHOOK_SECRET",
  "COMPOSIO_TRIGGER_ID",
];

/** What the app needs to create a letter in the drafts folder. */
export const letterSettings: SettingName[] = [
  "COMPOSIO_API_KEY",
  "COMPOSIO_USER_ID",
  "COMPOSIO_DRIVE_ACCOUNT_ID",
  "DRIVE_DRAFTS_FOLDER_ID",
];

/** What the app needs to have letters approved, and to email candidates and the manager. */
export const approvalSettings: SettingName[] = [
  ...letterSettings,
  "DRIVE_FINAL_FOLDER_ID",
  "COMPOSIO_GMAIL_ACCOUNT_ID",
  "HR_MAILBOX_EMAIL",
  "MANAGER_EMAIL",
  "APP_URL",
];

/** What the app needs to keep an uploaded document in Drive. */
export const originalSettings: SettingName[] = [
  "COMPOSIO_API_KEY",
  "COMPOSIO_USER_ID",
  "COMPOSIO_DRIVE_ACCOUNT_ID",
  "DRIVE_KNOWLEDGE_FOLDER_ID",
  "DRIVE_TEMPLATES_FOLDER_ID",
];

export function getSetting(name: SettingName): string {
  return requireSetting(name);
}
