import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { countEmployees } from "@/lib/db/employees";

/** Lets the LLM read how many employees there are. It gets the number and nothing else. */
export const countEmployeesTool = tool({
  description: "Returns how many employees are in the company's database.",
  inputSchema: z.object({}),
  execute: readCount,
});

async function readCount(): Promise<number> {
  try {
    return await countEmployees();
  } catch {
    // The LLM is told about a failure, so the database's own message stays out of it.
    throw new Error("The employee database didn't answer.");
  }
}
