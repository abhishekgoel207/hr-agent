import { createInterface } from "node:readline/promises";

/** Asks something in the terminal. True only when the answer is "yes". */
export async function askForYes(question: string): Promise<boolean> {
  const terminal = createInterface(process.stdin, process.stdout);
  const answer = await terminal.question(question);
  terminal.close();
  return answer.trim().toLowerCase() === "yes";
}
