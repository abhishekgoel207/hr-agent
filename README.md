# HR Agent

An HR onboarding app, built in small parts.

## Install

You need Node.js 26. In this folder, run:

```bash
npm install
```

## Add your settings

Copy `.env.example` to `.env.local` and fill in both values:

- `DATABASE_URL`: the external address of a Render Postgres database.
- `APP_PASSWORD`: the shared password that opens the app. Make it long, and use only letters and numbers.

Git ignores `.env.local`, so it stays on your computer.

## Set up the database

```bash
npm run db:migrate   # creates or updates the tables
npm run db:seed      # loads 10 made-up people, safe to run again
```

To view and edit rows, run `npm run db:studio` and open https://local.drizzle.studio in Chrome. If the page can't connect, click the icon to the left of the web address and turn on "Apps on device".

## Start

```bash
npm run dev
```

Then open http://localhost:3000. Type any username and the shared password. Press Ctrl+C in the terminal to stop the app.

If every page says the app is locked, `APP_PASSWORD` is missing.

## Put it online

The app runs on Render as a web service, in the same region as the database:

| Setting | Value |
| --- | --- |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm run start` |
| Health check path | `/api/health` |
| `DATABASE_URL` | The database's internal address |
| `APP_PASSWORD` | The shared password |

Render doesn't run migrations. If a change includes one, run `npm run db:migrate` on your computer before you deploy.
