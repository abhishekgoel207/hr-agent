import { inspect } from "node:util";
import { io } from "next/cache";
import { listEmployees } from "@/lib/db/employees";
import { EmployeeTable } from "./employee-table";
import { EmptyMessage } from "./empty-message";

/** Reads the employees and shows them, or a short message when it can't. */
export async function EmployeeList() {
  // Waits for a real visit, so nothing below is saved into the page when the app is built.
  await io();
  const employees = await tryToListEmployees();

  if (!employees) {
    return (
      <EmptyMessage>
        {"We can't load employees right now. Please try again."}
      </EmptyMessage>
    );
  }
  if (employees.length === 0) {
    return <EmptyMessage>No employees yet</EmptyMessage>;
  }
  return <EmployeeTable employees={employees} />;
}

/** Returns nothing if the database can't be reached. */
async function tryToListEmployees() {
  try {
    return await listEmployees();
  } catch (error) {
    // Terminal only. In development, console.error would also reach the browser.
    process.stderr.write(`Couldn't load employees: ${inspect(error)}\n`);
  }
}
