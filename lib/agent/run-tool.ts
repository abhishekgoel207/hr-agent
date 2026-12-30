import "server-only";
import { databaseCode } from "../postgres/errors";
import type { AgentUpdate } from "./chat";

export type Report = (update: AgentUpdate) => void;

/** Shows a step, and hides the technical message if something breaks. */
export async function runTool<Result>(
  report: Report,
  step: string,
  work: () => Promise<Result>,
): Promise<Result | { problem: string }> {
  report({ type: "step", text: `${step}…` });
  try {
    return await work();
  } catch (error) {
    process.stderr.write(`An agent tool failed (${databaseCode(error)}).\n`);
    return { problem: "Something didn't answer, so nothing was saved. The manager can try again." };
  }
}
