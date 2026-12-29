# Part 1.3: Screens

Add the four pages. Employees reads from the database we built in part 1.2.

## Build

**Layout**
- A simple menu on every page: Employees, Agent, Knowledge, Observability. Highlight the current page.
- Employees is the home page.
- Clean, plain design that also works on a phone. Reuse small shared components (menu, page title, status label, empty message).

**Employees**
- A read-only table: name, designation, employment type, country, start date, status. No clicking, editing, search or filters.
- Sort by first name, then last name.
- Use friendly wording: "Full-time", "Contractor", "India", "United States", "Pending approval". Show dates like "Mar 1, 2027", exactly as stored, with no time zone shift. Show a dash when a value is empty.
- Read from the database on every visit, never from a saved copy.
- Select only the columns shown. Do not fetch pay or email for this page.
- Queries live in `lib/db`, not in the page. They run on the server only.
- If there are no people, show "No employees yet".
- If the database can't be reached, show "We can't load employees right now. Please try again." and never the technical error.

**Agent, Knowledge and Observability**
- Title, one line saying what the page is for, and "Nothing here yet". No sample content, forms or buttons.
  - Agent: "Start an onboarding and approve letters."
  - Knowledge: "Upload the policies and templates the agent uses."
  - Observability: "See what the agent did for each candidate, and why."

## Do not add

Sign-in, sample data in code, new tables, tests, or any other service.

## I will verify

1. Employees shows the 10 people from the database.
2. I change a designation in Drizzle Studio and save it, then refresh the page. The new value appears.
3. All four menu links open.
