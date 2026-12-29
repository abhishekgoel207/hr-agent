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
- `APP_PASSWORD`: the shared password that opens the app. Make it long, and use only letters and numbers.
- `COMPOSIO_API_KEY`: a project API key from [Composio](https://dashboard.composio.dev), the service that sends the app's email. It starts with `ak_`.
- `COMPOSIO_USER_ID`: `hr-agent`. The app's connections are saved under this name in Composio.
- `HR_MAILBOX_EMAIL`: the Gmail address that the app sends from.
- `COMPOSIO_GMAIL_ACCOUNT_ID`: leave this empty until you connect the mailbox.
- `TEST_EMAIL`: the address that test emails go to.
- `APP_URL`: the app's address on Render, starting with `https://`. Only `npm run composio:listen` uses it.
- `COMPOSIO_WEBHOOK_SECRET` and `COMPOSIO_TRIGGER_ID`: leave these empty. `npm run composio:listen` fills them in.

If a value contains a `#` or a space, put double quotes around it.

Git ignores `.env.local`, so it stays on your computer.

## Set up the database

```bash
npm run db:migrate   # creates or updates the tables
npm run db:seed      # loads 10 made-up people, safe to run again
```

To view and edit rows, run `npm run db:studio` and open https://local.drizzle.studio in Chrome. If the page can't connect, click the icon to the left of the web address and turn on "Apps on device".

## Connect the HR mailbox

```bash
npm run composio:connect
```

1. Open the link it prints, sign in to Google as the HR mailbox, and allow access. If Google asks how long to allow it, choose ongoing access.
2. Copy the line it prints at the end into `.env.local`.

The app asks for full access to that one mailbox: read, send and delete. Composio's Google app has nothing narrower for Gmail.

The command is safe to run again. If the right mailbox is already connected, it changes nothing. If you connect a different mailbox, it tells you which one and turns that connection off.

## Start

```bash
npm run dev
```

Then open http://localhost:3000. Type any username and the shared password. Press Ctrl+C in the terminal to stop the app.

If every page says the app is locked, `APP_PASSWORD` is missing.

To check that sending works, open http://localhost:3000/checks and click "Send test email". If a setting is missing, the page names it. This page isn't in the menu.

## Put it online

The app runs on Render as a web service, in the same region as the database:

| Setting | Value |
| --- | --- |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm run start` |
| Health check path | `/api/health` |
| `DATABASE_URL` | The database's internal address |
| `APP_PASSWORD` | The shared password |
| `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID`, `COMPOSIO_GMAIL_ACCOUNT_ID`, `HR_MAILBOX_EMAIL`, `TEST_EMAIL` | The same values as in `.env.local` |
| `COMPOSIO_WEBHOOK_SECRET`, `COMPOSIO_TRIGGER_ID` | The values that `npm run composio:listen` writes into `.env.local` |

Render doesn't run migrations. If a change includes one, run `npm run db:migrate` on your computer before you deploy.

## Receive email

Composio tells the app on Render when an email reaches the HR inbox. Put the app online first. On Render's free plan it goes to sleep after 15 minutes without traffic and can miss emails, so open the app before you test, and move to a paid plan before real emails matter. Then run:

```bash
npm run composio:listen
```

1. The command registers `/api/webhooks/composio` on the app's Render address, turns on the Gmail trigger, and tells you how often Composio checks for new email.
2. It writes `COMPOSIO_WEBHOOK_SECRET` and `COMPOSIO_TRIGGER_ID` into `.env.local`. Copy both to Render.
3. Send an email to the HR mailbox, then open `/checks` on the Render address. The email appears in the list.

The command is safe to run again. If the Composio project already sends its events somewhere else, it asks before replacing that address. Run it again after connecting the mailbox again, because a trigger belongs to one connection.

The app saves the sender, subject and times, never the body. Composio keeps its own copy of each email, body included, for up to a year.
