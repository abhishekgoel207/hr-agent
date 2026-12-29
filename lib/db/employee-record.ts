import "server-only";
import { and, asc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { getDb } from ".";
import type { Pay } from "../pay";
import { contractorDetail, employee, fullTimeDetail } from "./schema";

export type Transaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];
type Database = ReturnType<typeof getDb> | Transaction;

/** Everything saved about one person, with their pay. */
export type EmployeeRecord = Omit<
  typeof employee.$inferSelect,
  "createdAt" | "updatedAt" | "endDate"
> & {
  pay: Pay | null;
  engagedThrough: (typeof contractorDetail.$inferSelect)["engagedThrough"] | null;
  parentCompanyName: string | null;
};

/** Finds people whose name or email contains every word. One more than the limit shows that there are others. */
export async function findEmployees(words: string[], limit: number) {
  const name = sql<string>`${employee.firstName} || ' ' || ${employee.lastName}`;
  const matches = words.map((word) => {
    // In a search pattern, these characters have a special meaning.
    const pattern = `%${word.replace(/[\\%_]/g, "\\$&")}%`;
    return or(ilike(name, pattern), ilike(employee.email, pattern));
  });

  return getDb()
    .select({
      id: employee.id,
      name,
      status: employee.status,
      designation: employee.designation,
    })
    .from(employee)
    .where(and(...matches))
    .orderBy(asc(employee.firstName), asc(employee.lastName))
    .limit(limit + 1);
}

/** Reads one person, or nothing if there is no such ID. */
export async function readEmployee(
  id: string,
  db: Database = getDb(),
): Promise<EmployeeRecord | undefined> {
  const [row] = await db
    .select({ employee, fullTimeDetail, contractorDetail })
    .from(employee)
    .leftJoin(fullTimeDetail, eq(fullTimeDetail.employeeId, employee.id))
    .leftJoin(contractorDetail, eq(contractorDetail.employeeId, employee.id))
    .where(eq(employee.id, id));
  if (!row) return undefined;

  const { firstName, lastName, email, designation, employmentType } = row.employee;
  const { country, stateRegion, startDate, status } = row.employee;
  return {
    ...{ id, firstName, lastName, email, designation, employmentType },
    ...{ country, stateRegion, startDate, status },
    pay: readPay(row.fullTimeDetail, row.contractorDetail),
    engagedThrough: row.contractorDetail?.engagedThrough ?? null,
    parentCompanyName: row.contractorDetail?.parentCompanyName ?? null,
  };
}

function readPay(
  salary: typeof fullTimeDetail.$inferSelect | null,
  contract: typeof contractorDetail.$inferSelect | null,
): Pay | null {
  if (salary) {
    const { annualSalary, currency } = salary;
    return { amount: Number(annualSalary), currency, per: "year" };
  }
  if (contract) {
    const { hourlyRate, currency } = contract;
    return { amount: Number(hourlyRate), currency, per: "hour" };
  }
  return null;
}

/** Makes other changes to this person wait until this one is finished. */
export async function lockEmployee(tx: Transaction, id: string) {
  await tx
    .select({ id: employee.id })
    .from(employee)
    .where(eq(employee.id, id))
    .for("update");
}

/** Makes others who add the same name wait, so one person is never added twice at once. */
export async function lockName(tx: Transaction, fullName: string) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${fullName.toLowerCase()}))`,
  );
}

/** Everyone else with exactly this name. Capital letters don't matter. */
export async function findSameName(
  tx: Transaction,
  { firstName, lastName }: { firstName: string; lastName: string },
  exceptId?: string,
) {
  return tx
    .select({
      id: employee.id,
      status: employee.status,
      designation: employee.designation,
    })
    .from(employee)
    .where(
      and(
        sql`lower(${employee.firstName}) = lower(${firstName})`,
        sql`lower(${employee.lastName}) = lower(${lastName})`,
        exceptId ? ne(employee.id, exceptId) : undefined,
      ),
    )
    .limit(5);
}

/** Whether someone else already has this email. */
export async function isEmailTaken(
  tx: Transaction,
  email: string,
  exceptId?: string,
): Promise<boolean> {
  const [other] = await tx
    .select({ id: employee.id })
    .from(employee)
    .where(
      and(
        sql`lower(${employee.email}) = lower(${email})`,
        exceptId ? ne(employee.id, exceptId) : undefined,
      ),
    )
    .limit(1);
  return other !== undefined;
}
