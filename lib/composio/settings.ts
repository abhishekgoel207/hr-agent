/** Everything the app needs to send email through Composio. */
const settingNames = [
  "COMPOSIO_API_KEY",
  "COMPOSIO_USER_ID",
  "COMPOSIO_GMAIL_ACCOUNT_ID",
  "HR_MAILBOX_EMAIL",
  "TEST_EMAIL",
] as const;

type SettingName = (typeof settingNames)[number];

/** Which settings have no value yet. Checks all of them unless given a shorter list. */
export function missingSettings(
  names: readonly SettingName[] = settingNames,
): SettingName[] {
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
