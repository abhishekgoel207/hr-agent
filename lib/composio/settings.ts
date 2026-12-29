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
  | "HR_MAILBOX_EMAIL"
  | "MANAGER_EMAIL"
  | "TEST_EMAIL";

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

/** What the app needs to create the test letter. */
export const letterSettings: SettingName[] = [
  "COMPOSIO_API_KEY",
  "COMPOSIO_USER_ID",
  "COMPOSIO_DRIVE_ACCOUNT_ID",
  "DRIVE_DRAFTS_FOLDER_ID",
];

/** Which of these settings have no value yet. */
export function missingSettings(names: SettingName[]): SettingName[] {
  return names.filter((name) => !readSetting(name));
}

export function getSetting(name: SettingName): string {
  const value = readSetting(name);
  if (!value) {
    throw new Error(
      `${name} is missing. Add it to .env.local, or to the environment variables on Render.`,
    );
  }
  return value;
}

function readSetting(name: SettingName): string | undefined {
  return process.env[name]?.trim();
}
