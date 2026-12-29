import "./load-env";
import { getDb } from "../lib/db";
import { contractorDetail, employee, fullTimeDetail } from "../lib/db/schema";

const db = getDb();

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type NewEmployee = typeof employee.$inferInsert;
type NewContract = typeof contractorDetail.$inferInsert;

type Person = NewEmployee & { email: string; country: "IN" | "US" };
type FullTimer = Person & { annualSalary: string };
type Contractor = Person & Omit<NewContract, "employeeId" | "currency">;

const currencyFor = { IN: "INR", US: "USD" } as const;

// Everyone below is made up. They live only in this file, never in app code.

const fullTimers: FullTimer[] = [
  {
    firstName: "Ananya",
    lastName: "Iyer",
    email: "ananya.iyer@example.com",
    designation: "Senior Software Engineer",
    country: "IN",
    stateRegion: "Karnataka",
    startDate: "2023-04-03",
    status: "active",
    annualSalary: "3200000.00",
  },
  {
    firstName: "Rohan",
    lastName: "Deshmukh",
    email: "rohan.deshmukh@example.com",
    designation: "Product Manager",
    country: "IN",
    stateRegion: "Maharashtra",
    startDate: "2022-08-16",
    status: "active",
    annualSalary: "3850000.00",
  },
  {
    firstName: "Priya",
    lastName: "Raghavan",
    email: "priya.raghavan@example.com",
    designation: "HR Operations Specialist",
    country: "IN",
    stateRegion: "Tamil Nadu",
    startDate: "2025-06-09",
    status: "active",
    annualSalary: "1150000.00",
  },
  {
    firstName: "Karthik",
    lastName: "Reddy",
    email: "karthik.reddy@example.com",
    designation: "Data Analyst",
    country: "IN",
    stateRegion: "Telangana",
    startDate: "2027-01-18",
    status: "accepted",
    annualSalary: "1650000.00",
  },
  {
    firstName: "Emily",
    lastName: "Hartwell",
    email: "emily.hartwell@example.com",
    designation: "Engineering Manager",
    country: "US",
    stateRegion: "California",
    startDate: "2022-01-10",
    status: "active",
    annualSalary: "198000.00",
  },
  {
    firstName: "Marcus",
    lastName: "Bennett",
    email: "marcus.bennett@example.com",
    designation: "Account Executive",
    country: "US",
    stateRegion: "Texas",
    startDate: "2027-02-01",
    status: "offered",
    annualSalary: "92000.00",
  },
  {
    firstName: "Grace",
    lastName: "Lindholm",
    email: "grace.lindholm@example.com",
    designation: "Financial Analyst",
    country: "US",
    stateRegion: "New York",
    startDate: "2027-03-01",
    status: "draft",
    annualSalary: "88000.00",
  },
];

const contractors: Contractor[] = [
  {
    firstName: "Meera",
    lastName: "Nambiar",
    email: "meera.nambiar@example.com",
    designation: "UX Designer",
    country: "IN",
    stateRegion: "Kerala",
    startDate: "2026-03-02",
    status: "active",
    hourlyRate: "2200.00",
    engagedThrough: "independent",
    contractEndDate: "2027-02-26",
  },
  {
    firstName: "Sofia",
    lastName: "Delgado",
    email: "sofia.delgado@example.com",
    designation: "DevOps Engineer",
    country: "US",
    stateRegion: "Colorado",
    startDate: "2026-05-04",
    status: "active",
    hourlyRate: "95.00",
    engagedThrough: "parent_company",
    parentCompanyName: "Bluepeak Staffing LLC",
    contractEndDate: "2027-04-30",
  },
  {
    firstName: "Daniel",
    lastName: "Okafor",
    email: "daniel.okafor@example.com",
    designation: "QA Engineer",
    country: "US",
    stateRegion: "Washington",
    startDate: "2026-11-16",
    status: "declined",
    hourlyRate: "65.00",
    engagedThrough: "independent",
    contractEndDate: "2027-05-14",
  },
];

/** Adds the person and returns their new id, or undefined if the email is already there. */
async function addEmployee(tx: Transaction, person: NewEmployee) {
  const [added] = await tx
    .insert(employee)
    .values(person)
    .onConflictDoNothing({ target: employee.email })
    .returning({ id: employee.id });
  return added?.id;
}

async function addFullTimer(tx: Transaction, fullTimer: FullTimer) {
  const { annualSalary, ...person } = fullTimer;
  const employeeId = await addEmployee(tx, {
    ...person,
    employmentType: "full_time",
  });
  if (!employeeId) return false;

  const currency = currencyFor[person.country];
  await tx.insert(fullTimeDetail).values({ employeeId, annualSalary, currency });
  return true;
}

async function addContractor(tx: Transaction, contractor: Contractor) {
  const {
    hourlyRate,
    engagedThrough,
    parentCompanyName,
    contractEndDate,
    ...person
  } = contractor;
  const employeeId = await addEmployee(tx, {
    ...person,
    employmentType: "contractor",
  });
  if (!employeeId) return false;

  await tx.insert(contractorDetail).values({
    employeeId,
    hourlyRate,
    currency: currencyFor[person.country],
    engagedThrough,
    parentCompanyName,
    contractEndDate,
  });
  return true;
}

/** Adds everyone who isn't there yet, all or nothing. People already there are left alone. */
async function seed() {
  const results = await db.transaction(async (tx) => {
    const added: boolean[] = [];
    for (const person of fullTimers) added.push(await addFullTimer(tx, person));
    for (const person of contractors) added.push(await addContractor(tx, person));
    return added;
  });

  const addedCount = results.filter(Boolean).length;
  console.log(
    `Added ${addedCount} people. ${results.length - addedCount} were already there.`,
  );
}

seed().finally(() => db.$client.end());
