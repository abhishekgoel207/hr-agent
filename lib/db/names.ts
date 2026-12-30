import "server-only";
import { getDb } from ".";
import { employee } from "./schema";

/** Everyone's first and last name, to keep names out of what the agent remembers. */
export async function listNames(): Promise<{ firstName: string; lastName: string }[]> {
  return getDb().select({ firstName: employee.firstName, lastName: employee.lastName }).from(employee);
}
