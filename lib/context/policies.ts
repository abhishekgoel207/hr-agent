import "server-only";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { getContextDb } from ".";
import { isSameDocument } from "./documents";
import { document } from "./schema";

const columns = {
  id: document.id,
  title: document.title,
  kind: document.kind,
  country: document.country,
  employmentType: document.employmentType,
  versionNo: document.versionNo,
  isActive: document.isActive,
  indexStatus: document.indexStatus,
  driveFileId: document.driveFileId,
};
const isPolicy = eq(document.kind, "policy");

/** What is saved about a policy. Its text is read from the original file. */
export type Policy = NonNullable<Awaited<ReturnType<typeof findPolicy>>>;

export async function findPolicy(id: string) {
  const [policy] = await getContextDb().select(columns).from(document).where(and(isPolicy, eq(document.id, id)));
  return policy as typeof policy | undefined;
}

/** Every version of every policy, the newest version of each title first. */
export async function listPolicies(): Promise<Policy[]> {
  return getContextDb()
    .select(columns)
    .from(document)
    .where(isPolicy)
    .orderBy(asc(document.title), desc(document.versionNo));
}

/** The version in use now, if it is newer than this one. */
export async function findNewerPolicy(policy: Policy): Promise<Policy | undefined> {
  const [newer] = await getContextDb()
    .select(columns)
    .from(document)
    .where(and(isSameDocument(policy), eq(document.isActive, true), gt(document.versionNo, policy.versionNo)));
  return newer;
}
