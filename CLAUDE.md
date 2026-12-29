# HR Agent

An HR onboarding app, built in small parts. Specs are in `docs/`.

## Rules for every part

- Build only what the current part asks for. Show a short plan first and wait for my OK.
- Everything shown in the app comes from the real database. Never hard-code sample data in pages or code. If there is no data, show a short "nothing here yet" message.
- Do not write test cases. Tell me how to verify by hand instead.
- Read a service's current official docs before writing code for it. Tell me if they differ from my prompt.
- Small functions, clear names, one job per file. Each outside service gets its own module in `lib/`.
- Keys live in environment variables. Never print them or ask me to paste one in chat. Keep `.env.example` up to date with names only.
- Never log email bodies.
- Ask before you commit, push or deploy.
- End each part by telling me how to verify it, then stop.
