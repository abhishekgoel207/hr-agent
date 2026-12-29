import "server-only";
import { asc } from "drizzle-orm";
import { getDb } from ".";
import { employee } from "./schema";

/** One row of the Employees page. */
export type EmployeeRow = Awaited<ReturnType<typeof listEmployees>>[number];

/** Everyone, by first name, then last name. Only what the page shows: no pay, no email. */
export async function listEmployees() {
  return getDb()
    .select({
      firstName: employee.firstName,
      lastName: employee.lastName,
      designation: employee.designation,
      employmentType: employee.employmentType,
      country: employee.country,
      startDate: employee.startDate,
      status: employee.status,
    })
    .from(employee)
    .orderBy(asc(employee.firstName), asc(employee.lastName));
}

/** How many employees there are. */
export async function countEmployees(): Promise<number> {
  return getDb().$count(employee);
}
