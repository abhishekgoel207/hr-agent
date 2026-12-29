# Part 1.1: Project scaffolding

We are building an HR onboarding app in small parts. This part only sets up an empty, working project. The database comes next (1.2), and the screens after that (1.3).

## Build

- A Next.js app (App Router, TypeScript strict, Tailwind, ESLint) in this folder. Name the package `hr-agent`, because npm does not allow the capital letters in the folder name. Keep the `docs` folder.
- One plain home page that says "HR Agent". No menu, no other pages, no sample data.
- `.env.example` with names only (empty for now). Keep `.env.local` out of git.
- A short README: how to install and start the app.
- Set up git in this folder if it isn't already. Ask before the first commit.

## Also create a short CLAUDE.md with these rules for every part

- Build only what the current part asks for. Show a short plan first and wait for my OK.
- Everything shown in the app comes from the real database. Never hard-code sample data in pages or code. If there is no data, show a short "nothing here yet" message.
- Do not write test cases. Tell me how to verify by hand instead.
- Read a service's current official docs before writing code for it. Tell me if they differ from my prompt.
- Small functions, clear names, one job per file. Each outside service gets its own module in `lib/`.
- Keys live in environment variables. Never print them or ask me to paste one in chat. Keep `.env.example` up to date with names only.
- Never log email bodies.
- Ask before you commit, push or deploy.
- End each part by telling me how to verify it, then stop.

## Do not add

A database, screens, sample data, sign-in, AI, tests or any outside service.

## I will verify

1. The app starts without errors.
2. The local address shows "HR Agent".
