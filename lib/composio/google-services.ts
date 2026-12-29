import type { SettingName } from "./settings";

/** A Google service that the app reaches through Composio. */
export type GoogleService = {
  name: string;
  /** Composio's own name for it. */
  toolkit: string;
  /** What this app's setup for it is called in Composio. */
  setupName: string;
  /** The only permission the app asks Google for. */
  permission: string;
  /** What that permission allows, for the person who approves it. */
  permissionMeaning: string;
  connectCommand: string;
  accountSetting: SettingName;
  /** What to say when it answers, but doesn't accept what it was sent. */
  notAccepted: string;
};

export const gmail: GoogleService = {
  name: "Gmail",
  toolkit: "gmail",
  setupName: "HR Agent Gmail",
  permission: "https://mail.google.com/",
  permissionMeaning: `That means full access to the mailbox: read, send and delete.
Composio's Google app has nothing narrower for Gmail.`,
  connectCommand: "npm run composio:connect",
  accountSetting: "COMPOSIO_GMAIL_ACCOUNT_ID",
  notAccepted:
    "Gmail didn't accept the email. Check the address it was going to.",
};

export const drive: GoogleService = {
  name: "Google Drive",
  toolkit: "googledrive",
  setupName: "HR Agent Drive",
  permission: "https://www.googleapis.com/auth/drive.file",
  permissionMeaning: `That covers only the files and folders this app creates.
It can't see anything else in the Drive.`,
  connectCommand: "npm run composio:connect-drive",
  accountSetting: "COMPOSIO_DRIVE_ACCOUNT_ID",
  notAccepted:
    "Google Drive didn't accept the request. Check the folders with npm run composio:connect-drive.",
};
