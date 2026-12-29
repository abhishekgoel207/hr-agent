import { callDrive } from "./drive";

/** Someone who can open a folder. */
export type Person = { who: string; role: string };

type Permission = { role: string; emailAddress?: string; displayName?: string };

/** Everyone who can open a folder, apart from its owner. */
export async function listPeople(
  accountId: string,
  folderId: string,
): Promise<Person[]> {
  const found = await callDrive(accountId, {
    method: "GET",
    path: `files/${folderId}/permissions`,
    query: { fields: "permissions(role,emailAddress,displayName)" },
  });
  const { permissions = [] } = found as { permissions?: Permission[] };
  return permissions
    .filter(({ role }) => role !== "owner")
    .map(({ role, emailAddress, displayName }) => ({
      who: emailAddress ?? displayName ?? "anyone with the link",
      role,
    }));
}

/** Lets one person read a folder and everything in it. Google sends them no email about it. */
export async function shareWithViewer(
  accountId: string,
  folderId: string,
  address: string,
): Promise<void> {
  await callDrive(accountId, {
    method: "POST",
    path: `files/${folderId}/permissions`,
    query: { sendNotificationEmail: "false", fields: "id" },
    body: { type: "user", role: "reader", emailAddress: address },
  });
}
