# Part 1.2: Database

Create the records database tables in Render Postgres and load 10 made-up people. No screens in this part.

## Already done by me

- A Render Postgres database named `hr-records`.
- Its External Database URL is in `.env.local` as `DATABASE_URL`. If it is missing or doesn't connect, stop and tell me. Never print it.

## Build

- Drizzle ORM with a standard Postgres driver and one small shared connection pool, in `lib/db`. Connect with SSL.
- One migration that creates the six tables below.
- `npm run db:migrate`: applies migrations.
- `npm run db:seed`: loads the made-up people. Running it twice must not create duplicates. People live only in this seed script, never in app code.
- `npm run db:studio`: opens Drizzle Studio so I can view and edit rows.

## Rules for all tables

- `id` is a uuid made by the database, unless noted.
- Every table has `created_at`. Every table except `agent_event` has `updated_at`, which changes whenever the row changes. All times are timestamptz.
- Money is numeric(14,2) and can't be negative.
- "Required" means it can't be empty. Everything else may be empty.
- Links are real foreign keys. Deleting a person who has letters or events must be refused.

## Tables

**manager**
- full_name: text, required
- email: text, required, unique
- password_hash: text, required
- is_active: boolean, required, default true

**employee**
- first_name, last_name: text, required
- email: text, unique; required unless status is draft
- designation: text
- employment_type: full_time, contractor
- country: IN, US
- state_region: text
- start_date, end_date: date
- status: required, default draft. Values: draft, pending_approval, offered, change_requested, accepted, declined, withdrawn, active, notice_period, exited

**full_time_detail**
- employee_id: primary key, links to employee
- annual_salary: money, required
- currency: INR, USD, required

**contractor_detail**
- employee_id: primary key, links to employee
- hourly_rate: money, required
- currency: INR, USD, required
- engaged_through: independent, parent_company, required
- parent_company_name: text; required when engaged_through is parent_company
- contract_end_date: date

**letter** (one row per version of a joining letter)
- employee_id: links to employee, required
- version_no: integer, required; unique for each employee
- status: required, default draft. Values: draft, waiting_approval, approved, sent, replaced, accepted
- terms: jsonb, required
- template_used: jsonb, required
- change_summary: text
- drive_draft_file_id: text, required
- drive_final_file_id: text
- approval_basis: manager, existing_policy
- approved_by_manager_id: links to manager; required when approval_basis is manager
- approved_at, sent_at, accepted_at: timestamptz

**agent_event** (important points in the agent's work)
- employee_id: links to employee, required
- letter_id: links to letter
- occurred_at: timestamptz, required, default now
- kind: required. Values: started, letter_drafted, letter_sent, candidate_reply, decision, reminder, status_change, problem
- summary: text, required
- decision, reason: text
- context_used: jsonb
- action_needed: boolean, required, default false
- action_type: approve_letter, approve_change, deadline_choice, approve_withdrawal, approve_memory, fix_problem; required when action_needed is true
- action_result: approved, changes_requested, declined, more_time, withdraw, done
- action_comment: text
- action_by_manager_id: links to manager
- action_at: timestamptz
- message_ref: text, unique
- trace_id: text

## The 10 people

- 5 in India, 5 in the US. 7 full-time, 3 contractors, one of them through a parent company.
- Mostly active, plus at least one each of draft, offered, accepted and declined.
- Realistic made-up names, designations, regions and start dates. Emails at example.com.
- Each person has the matching pay row: INR for India, USD for the US.
- Leave manager, letter and agent_event empty. They fill up when those features are built.

## Do not add

Screens, sign-in, tests, or any other service.

## I will verify

1. `npm run db:studio` shows six tables, with 10 rows in employee, 7 in full_time_detail and 3 in contractor_detail.
2. Running `npm run db:seed` again still leaves 10 people.
