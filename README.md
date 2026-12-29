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

To check that email works, open http://localhost:3000/checks and click "Send test email". If a setting is missing, the page names it. This page isn't in the menu.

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

Render doesn't run migrations. If a change includes one, run `npm run db:migrate` on your computer before you deploy.
