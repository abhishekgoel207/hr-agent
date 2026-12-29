import { callGoogle, type GoogleRequest } from "./google-call";
import { drive } from "./google-services";
import { readText } from "./read-text";
import { withTimeLimit } from "./time-limit";

const DRIVE_URL = "https://www.googleapis.com/drive/v3";

type DriveRequest = Omit<GoogleRequest, "url"> & {
  /** The end of the Drive address to call, such as "files". */
  path: string;
};

/** Asks Drive which Google account a connection opens. */
export async function getDriveAddress(accountId: string): Promise<string> {
  const about = await callDrive(accountId, {
    method: "GET",
    path: "about",
    query: { fields: "user(emailAddress)" },
  });
  const { user } = about as { user?: unknown };
  return readText(user, "emailAddress");
}

/** Calls Drive once, for up to 30 seconds. */
export async function callDrive(
  accountId: string,
  { path, ...request }: DriveRequest,
): Promise<unknown> {
  const { data } = await withTimeLimit((signal) =>
    callGoogle(
      drive,
      accountId,
      { ...request, url: `${DRIVE_URL}/${path}` },
      signal,
    ),
  );
  return data;
}
