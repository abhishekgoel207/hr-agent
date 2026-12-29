# Part 3.1: Knowledge database

Create a second, separate database for what the agent knows: company documents and their searchable pieces. No screens in this part. Upload comes in 3.2 and search in 3.3. Ignore `docs/later`.

## Where it lives

- On the **same Render Postgres server** as the records (`hr-records`), to avoid a second paid server, but as its own database named `hr_context`. It must not be extra tables or a schema inside the records database.
- Nothing is created yet. This part creates it.

## Build

**1. Create the database: `npm run context:create`**
- Connects with `DATABASE_URL`, creates `hr_context` on the same server if it doesn't exist, and changes nothing else. Safe to run again.
- Writes `CONTEXT_DATABASE_URL` into `.env.local`: the same address as `DATABASE_URL`, with only the database name changed. Never print it.
- If Render refuses, stop and tell me. Don't fall back to the records database.

**2. Keep the two databases apart**
- Records and context each get their own connection pool, schema folder, migrations folder and Drizzle config. Reuse the same connection rules, including the full certificate check for External URLs.
- No table, query or foreign key ever crosses between them.
- The existing `db:migrate` and `db:studio` keep working for records exactly as now. Add `context:migrate` and `context:studio` for the new one.
- Both share one small server, so keep the context pool to at most 3 connections.
- Before every context migration, check that the two URLs name different databases. If they are the same, stop.

**3. Turn on pgvector** in the first context migration. Read Render's and Drizzle's current docs for it.

**4. Two tables**

Every `id` is a uuid made by the database. Both tables have `created_at`; `document` also has `updated_at`.

**document** (a file I upload)
- title: text, required
- kind: policy, template; required
- country: IN, US, BOTH; required
- employment_type: full_time, contractor; required when kind is template
- version_no: whole number, required, default 1
- is_active: boolean, required, default true
- drive_file_id: text, required
- index_status: not_needed, waiting, ready, failed; required

**document_chunk** (one searchable piece of a policy)
- document_id: links to document, required. Deleting a document deletes its pieces
- chunk_no: whole number, required; unique within a document
- section_title: text
- content: text, required
- country: IN, US, BOTH; required
- embedding: vector(1536), required
- embedding_model: text, required

Don't add a vector index. With this few documents, an exact search is fast and more accurate.

**5. Settings**
- New name: `CONTEXT_DATABASE_URL`. Update `.env.example` and the README.

## Then guide me, one instruction at a time, waiting after each

It is not done until the check below passes.

1. Run `context:create`, then `context:migrate`, from my laptop.
2. Add `CONTEXT_DATABASE_URL` in Render: the Internal URL of `hr-records`, with the database name at the end changed to `hr_context`. I enter it myself.
3. Commit and deploy. Ask me before you push.

## Do not add

Screens, sample documents, upload, search, the memory table or tests.

## I will verify

1. `npm run context:studio` shows two empty tables: document and document_chunk.
2. `npm run db:studio` still shows the records tables, and Employees still shows 10 people on the Render address.
