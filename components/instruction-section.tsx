import { io } from "next/cache";
import { listInstructionRows } from "@/lib/context/instructions";
import { describeInstruction, describeScope } from "@/lib/instructions/instruction";
import { databaseCode } from "@/lib/postgres/errors";
import { InstructionRow } from "./instruction-row";

/** What the manager told the agent to do from now on. */
export async function InstructionSection() {
  // Waits for a real visit, so nothing below is saved into the page when the app is built.
  await io();
  const rows = await tryToList();
  return (
    <section className="rounded-lg border border-gray-200 p-4 text-sm sm:p-6">
      <h2 className="text-base font-semibold">Standing instructions</h2>
      <p className="mt-1 text-gray-600">
        What you told the agent to do from now on. To add one, tell the agent.
      </p>
      {!rows && <p className="mt-4">We can&apos;t load these right now. Please try again.</p>}
      {rows?.length === 0 && <p className="mt-4 text-gray-600">Nothing here yet</p>}
      {rows && rows.length > 0 && (
        <ul className="mt-4 divide-y divide-gray-200">
          {rows.map((row) => (
            <InstructionRow
              key={row.id}
              id={row.id}
              wording={describeInstruction(row)}
              scope={describeScope(row)}
              savedAt={row.createdAt.toISOString()}
              timesApplied={row.timesApplied}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Returns nothing if the database can't be reached. */
async function tryToList() {
  try {
    return await listInstructionRows();
  } catch (error) {
    process.stderr.write(`Couldn't load standing instructions (${databaseCode(error)}).\n`);
  }
}
