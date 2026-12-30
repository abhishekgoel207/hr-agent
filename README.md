# HR Agent

An HR onboarding app, built in small parts.

## Install

You need Node.js 26. In this folder, run:

```bash
npm install
```

## Add your settings

Copy `.env.example` to `.env.local` and fill in the values:

- `DATABASE_URL`: the external address of a Render Postgres database.
- `CONTEXT_DATABASE_URL`: leave this empty. `npm run context:create` fills it in.
- `APP_PASSWORD`: the shared password that opens the app. Make it long, and use only letters and numbers.
- `COMPOSIO_API_KEY`: a project API key from [Composio](https://dashboard.composio.dev), the service that sends the app's email. It starts with `ak_`.
- `COMPOSIO_USER_ID`: `hr-agent`. The app's connections are saved under this name in Composio.
- `HR_MAILBOX_EMAIL`: the Gmail address that the app sends from.
- `COMPOSIO_GMAIL_ACCOUNT_ID`: leave this empty until you connect the mailbox.
- `TEST_EMAIL`: the address that test emails go to.
- `APP_URL`: the app's address on Render, starting with `https://`. `npm run composio:listen` and the links in alerts use it.
- `COMPOSIO_WEBHOOK_SECRET` and `COMPOSIO_TRIGGER_ID`: leave these empty. `npm run composio:listen` fills them in.
- `MANAGER_EMAIL`: the Google account that can read the offer letters and the uploaded documents, and edit the letter templates. Alerts about approvals and replies go there too.
- `MANAGER_NAME`: that person's name. Approvals are recorded under it.
- `TEST_RECIPIENTS`: the only addresses that the app may email as candidates, with commas between them. Use inboxes of your own. If it is empty, no candidate gets an email.
- `COMPOSIO_DRIVE_ACCOUNT_ID`, `DRIVE_DRAFTS_FOLDER_ID`, `DRIVE_FINAL_FOLDER_ID`, `DRIVE_KNOWLEDGE_FOLDER_ID` and `DRIVE_TEMPLATES_FOLDER_ID`: leave these empty. `npm run composio:connect-drive` fills them in.
- `OPENROUTER_API_KEY`: a key from [OpenRouter](https://openrouter.ai/settings/keys), the service that runs the AI models. Give it a small spending limit.
- `LLM_MODEL`: the model that answers questions, by its OpenRouter name, such as `z-ai/glm-5.3`.

If a value contains a `#` or a space, put double quotes around it.

Git ignores `.env.local`, so it stays on your computer.

## Set up the database

```bash
npm run db:migrate   # creates or updates the tables
npm run db:seed      # loads 10 made-up people, safe to run again
npm run manager:create   # adds the manager from MANAGER_NAME and MANAGER_EMAIL, safe to run again
```

To view and edit rows, run `npm run db:studio` and open https://local.drizzle.studio in Chrome. If the page can't connect, click the icon to the left of the web address and turn on "Apps on device".

## Set up the knowledge database

What the agent knows, such as company documents, lives in a second database named `hr_context`. It is on the same Postgres server, but shares no tables or queries with the records.

```bash
npm run context:create    # creates the database and saves its address in .env.local
npm run context:migrate   # creates or updates its tables
```

Both are safe to run again. To view its rows, run `npm run context:studio` and open the address it prints. The migrate and studio commands stop if `CONTEXT_DATABASE_URL` and `DATABASE_URL` name the same database.

After you change a table in `lib/context/schema`, make a migration with `npx drizzle-kit generate --config=drizzle.context.config.ts`.

## Connect the HR mailbox

```bash
npm run composio:connect
```

1. Open the link it prints, sign in to Google as the HR mailbox, and allow access. If Google asks how long to allow it, choose ongoing access.
2. Copy the line it prints at the end into `.env.local`.

The app asks for full access to that one mailbox: read, send and delete. Composio's Google app has nothing narrower for Gmail.

The command is safe to run again. If the right mailbox is already connected, it changes nothing. If you connect a different mailbox, it tells you which one and turns that connection off.

## Connect Google Drive

The app saves offer letters and uploaded documents in the HR account's Google Drive. Fill in `MANAGER_EMAIL` first, then run:

```bash
npm run composio:connect-drive
```

1. Open the link it prints, sign in to Google as the HR account, and allow access. If Google asks how long to allow it, choose ongoing access.
2. The command makes four folders: `Offer letters - drafts`, `Offer letters - final`, `HR knowledge` and `Joining letter templates`. It also moves any template uploaded earlier into the last one. It writes their IDs and the connection's ID into `.env.local`.
3. It shows the manager's address. Type `yes` to let that person edit the templates and read the other folders. They can't share them with others. Google sends them no email about it.

The app can only reach files it made itself, and nothing else in that Drive. If you later use your own Google app instead of Composio's, that app can't reach these folders and letters.

What the app saves in Drive goes straight to Google, and Composio only sees its name and folder. What the app reads from Drive passes through Composio, because Composio offers no other way: templates, policies, and the PDF of each letter that is sent for approval, with the pay in it.

The command is safe to run again. It finds its folders even if you rename them, and tells you if anyone else has access. If the manager changes, update `MANAGER_EMAIL` and run it again. Then remove the previous manager with each folder's Share button in Google Drive.

## Set up the AI models

In OpenRouter's [privacy settings](https://openrouter.ai/settings/privacy), require zero data retention for every group of models, and choose "ZDR only" wherever it offers to allow Safety Retention. This covers everything you do with that OpenRouter account.

The app also asks for zero data retention on every request. On its own, that still allows Safety Retention providers, which may keep prompts to check for abuse. If no provider qualifies, the request fails. OpenRouter also scans for child abuse material, and may keep what it flags.

The LLM must be able to use tools. Embeddings always use `openai/text-embedding-3-small`.

## Start

```bash
npm run dev
```

Then open http://localhost:3000. Type any username and the shared password. Press Ctrl+C in the terminal to stop the app.

If every page says the app is locked, `APP_PASSWORD` is missing.

To check the connections, open http://localhost:3000/checks. "Send test email" checks Gmail, "Create test letter" checks Google Drive, and the three AI buttons check OpenRouter. Each press of an AI button costs a little. If a setting is missing, the page names it. This page isn't in the menu.

## Upload documents

On the Knowledge page, choose Policy and upload one Word file (.docx) at a time, up to 10 MB. The original goes to the `HR knowledge` folder in Google Drive. For templates, see the next part.

- A policy is split into sections at its headings, and each section is embedded so it can be searched by meaning. Use Word's own heading styles, because bold text alone doesn't count as a heading.
- Uploading the same title and country again adds a new version, after asking. The version in use stays in use until the new one is ready.
- If an upload fails, or stays on "Waiting" because the app restarted, upload the file again.

Keep local copies of real documents in a `samples` folder. Git ignores it.

## Letter templates

On the Knowledge page, choose Template and add several Word files at once, as they are. They can have blanks, brackets, fields or a sample person's details in them. Use made-up samples, not a real person's letter: templates pass through Composio and go to OpenRouter.

1. The files go to the `Joining letter templates` folder in Google Drive.
2. The agent reads each one and says what it is for. Correct the table where needed, then press "Looks right". Until then a template can't be used.
3. To change the wording, edit that same file with "Edit in Drive". The app downloads it again for every letter and keeps no copy of its text. If an edit changes what the template is for, it goes back to the table.

Don't save a template as a Google Doc, and don't add new files in Drive, because the app can't see those.

For a letter, the LLM finds the places to fill in, section by section, in `lib/letters`. Our code cuts each place down to the blank or sample detail, looks for repeats, writes the values from the record or from what the manager said, and proves that nothing else changed. A separate LLM call then reads the finished letter. What it finds is shown under "Please check".

Drafts are Google Docs in `Offer letters - drafts`. A new version replaces the earlier draft. Only joining letters can be drafted so far. Other types can be added and understood.

## Talk to the agent

On the Agent page, ask in plain words to onboard someone. The agent finds or creates the person's record, asks for what is missing and saves it. When nothing is missing, it asks before drafting the joining letter. When the draft is right, it asks whether it is ready for your approval.

- It works from `skills/hr-offer-management/SKILL.md`, which it reads on every request.
- The rules that matter are in code, in `lib/agent`, and not only in its instructions. For example, only a draft can be changed, and pay is saved only after a reply has repeated it in full.
- The chat isn't stored. After a refresh, write "Continue with" and the person's name.
- Messages and records go to OpenRouter with zero data retention. Messages, names and pay are never logged.

## Approve and send letters

"Waiting for you" on the Agent page lists everything that only you can settle. Only its buttons decide. Typing "approved" in the chat, or answering an alert, does nothing.

- A request shows one exact PDF and the email that goes with it. "Approve and send" copies that PDF to `Offer letters - final` and emails it, with no AI in between. If the letter, the record or the file changed since the request, nothing happens and you are told why.
- "Ask for changes" puts the letter back to a draft, and the agent picks up your comment in the chat.
- While a request waits, the person's details can't be changed.
- Each email is marked before Gmail is called, and carries a hidden ID. If it isn't clear whether it went out, the app looks for that ID in the Sent folder. "Send again" does the same first, so nothing goes out twice.
- Emails to candidates only go to the addresses in `TEST_RECIPIENTS`. This stays until the app has real sign-in.

The code is in `lib/approvals` and `lib/outbound`.

## Candidates' replies

A reply to a letter wakes the agent. It checks that the address is on record and that Gmail confirms it, reads only the new text, and lists what the person wants. Our code then decides what happens:

| Reply | What happens |
| --- | --- |
| A clear yes | The letter and the person become Accepted, a copy of the reply goes to the final folder, and you get an alert |
| A yes after the accept-by date | It waits for your button |
| No | The person becomes Declined |
| A policy question | An answer from the policies for their country, checked by a second AI call |
| Existing policy text, or the spelling of their own name | A new version goes out without you |
| Any other change, such as pay, start date or extra days off | A new version and its email are prepared, and wait for your button |
| Anything else that needs a person | It waits for your answer |

- Code decides whether a new version may go out alone, by comparing it with the last one you approved.
- New terms stay on the prepared version. The record changes only when you approve.
- The agent sends one person at most 3 emails a day by itself. After that, its text waits for you.
- An email can't approve anything or change the agent's rules. If one tries, the agent does nothing and tells you.
- Emails are handled one at a time. After 3 failed tries, you see the problem. "Check for new replies" also finds emails that arrived while the app was asleep.

The app keeps what a reply asked for, with the exact words it relies on, but not the whole email. The new text goes to OpenRouter with zero data retention and is never logged. The code is in `lib/replies` and `lib/changes`.

## Standing instructions

Tell the agent how you want things done from now on, such as "for full-time hires in India, always ask for the reporting manager". It proposes the wording, and only your Save button saves it, in the `memory` table of the knowledge database. The agent then follows it for everyone it applies to. See and remove them on the Knowledge page. At most 50 can be saved.

An instruction can't name a person, hold a pay amount or weaken a rule. The checks are in `lib/instructions`. The wording goes to OpenRouter with each message, and is never logged.

## Search the policies

Under "Try a question" on the Knowledge page, type a question and choose a country. The app finds the 20 closest sections of the policies in use for that country or for both. The LLM then keeps up to 5 that address the question, best first, or none. It doesn't write an answer.

The question and those sections go to OpenRouter with zero data retention. Neither is logged. The limits, such as the minimum score, are in `lib/knowledge/search-rules.ts`.

## Company policies in the chat

Ask the agent what a policy says. It answers only from the policies on the Knowledge page, names the policy and the section, and says so when no policy covers the question.

You can also ask it to add policy text to a letter. It names the exact sections and asks you first. The app then copies them word for word from the original Word file in Drive to the end of the letter, under "Company policies". The text stays in later versions until you ask to take it out. Sections with pictures, footnotes or tracked changes can't be copied. Links in the text are copied as plain words.

## Put it online

The app runs on Render as a web service, in the same region as the database:

| Setting | Value |
| --- | --- |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm run start` |
| Health check path | `/api/health` |
| `DATABASE_URL` | The database's internal address |
| `CONTEXT_DATABASE_URL` | The same internal address, with the database name at the end changed to `hr_context` |
| `APP_PASSWORD` | The shared password |
| `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID`, `COMPOSIO_GMAIL_ACCOUNT_ID`, `HR_MAILBOX_EMAIL`, `TEST_EMAIL` | The same values as in `.env.local` |
| `APP_URL`, `MANAGER_EMAIL`, `MANAGER_NAME`, `TEST_RECIPIENTS` | The same values as in `.env.local` |
| `COMPOSIO_WEBHOOK_SECRET`, `COMPOSIO_TRIGGER_ID` | The values that `npm run composio:listen` writes into `.env.local` |
| `COMPOSIO_DRIVE_ACCOUNT_ID`, `DRIVE_DRAFTS_FOLDER_ID`, `DRIVE_FINAL_FOLDER_ID`, `DRIVE_KNOWLEDGE_FOLDER_ID`, `DRIVE_TEMPLATES_FOLDER_ID` | The values that `npm run composio:connect-drive` writes into `.env.local` |
| `OPENROUTER_API_KEY`, `LLM_MODEL` | The same values as in `.env.local` |

Render doesn't run migrations. If a change includes one, run `npm run db:migrate` or `npm run context:migrate` on your computer before you deploy.

## Receive email

Composio tells the app on Render when an email reaches the HR inbox. Put the app online first. On Render's free plan it goes to sleep after 15 minutes without traffic and can miss emails, so open the app before you test, and move to a paid plan before real emails matter. Then run:

```bash
npm run composio:listen
```

1. The command registers `/api/webhooks/composio` on the app's Render address, turns on the Gmail trigger, and tells you how often Composio checks for new email.
2. It writes `COMPOSIO_WEBHOOK_SECRET` and `COMPOSIO_TRIGGER_ID` into `.env.local`. Copy both to Render.
3. Send an email to the HR mailbox, then open `/checks` on the Render address. The email appears in the list.

The command is safe to run again. If the Composio project already sends its events somewhere else, it asks before replacing that address. Run it again after connecting the mailbox again, because a trigger belongs to one connection.

For each email, the app saves the sender and the times, never the subject or body. Composio keeps its own copy of each email, body included, for up to a year.
