# HR Agent

An HR onboarding app, built in small parts.

## Install

You need Node.js 22.12 or newer. In this folder, run:

```bash
npm install
```

## Set up the database

Copy `.env.example` to `.env.local` and fill in `DATABASE_URL` with the external address of a Render Postgres database. Then run:

```bash
npm run db:migrate   # creates or updates the tables
npm run db:seed      # loads 10 made-up people, safe to run again
```

To view and edit rows, run `npm run db:studio` and open https://local.drizzle.studio in Chrome. If the page can't connect, click the icon to the left of the web address and turn on "Apps on device".

## Start

```bash
npm run dev
```

Then open http://localhost:3000. Press Ctrl+C in the terminal to stop the app.
