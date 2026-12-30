"use server";

import { z } from "zod";
import type { ConfirmedDetails } from "@/lib/context/templates";
import { findProblem } from "@/lib/find-problem";
import {
  searchPolicies,
  type PolicySearch,
  type SearchResult,
} from "@/lib/knowledge/search-policies";
import { searchSettings, uploadSettings } from "@/lib/knowledge/settings";
import {
  confirmFromPage,
  readFromDriveAgain,
  removeFromPage,
  reopenFromPage,
} from "@/lib/knowledge/template-changes";
import { databaseCode } from "@/lib/postgres/errors";

/** Why a change didn't work, or null when it did. */
export type ActionResult = { reason: string | null };

/** Puts templates in use, with the manager's corrections. */
export async function confirm(rows: ConfirmedDetails[]): Promise<ActionResult> {
  return change(() => confirmFromPage(rows));
}

export async function readAgain(id: string): Promise<ActionResult> {
  return changeOne(id, readFromDriveAgain);
}

/** Takes a template out of use until its details are confirmed again. */
export async function reviewAgain(id: string): Promise<ActionResult> {
  return changeOne(id, reopenFromPage);
}

export async function dontUse(id: string): Promise<ActionResult> {
  return changeOne(id, removeFromPage);
}

async function changeOne(id: string, work: (id: string) => Promise<string | null>): Promise<ActionResult> {
  return z.uuid().safeParse(id).success
    ? change(() => work(id))
    : { reason: "Reload the page and try again." };
}

async function change(work: () => Promise<string | null>): Promise<ActionResult> {
  const problem = await findProblem(uploadSettings);
  if (problem) return { reason: problem };
  try {
    return { reason: await work() };
  } catch (error) {
    process.stderr.write(`Couldn't change a template (${databaseCode(error)}).\n`);
    return { reason: "The database didn't answer. Try again." };
  }
}

/** Runs a search from the Knowledge page. */
export async function tryQuestion(search: PolicySearch): Promise<SearchResult> {
  const reason = await findProblem(searchSettings);
  return reason ? { ok: false, reason } : searchPolicies(search);
}
