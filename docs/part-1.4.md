# Part 1.4: Put the app online

Get the app ready for Render, then guide me through deploying it.

## Build

**Database connection**
- On Render, `DATABASE_URL` will be the database's Internal URL. My laptop keeps the External URL.
- `lib/db/connection.ts` now always requires a fully checked certificate, which Render's internal address doesn't have, so the live app could not connect.
- Change it: when the host is Render's internal private address (a short name starting with `dpg-` and with no dots), connect without SSL, because that traffic stays on Render's private network. For every other address, keep the full certificate check. Never turn off certificate checking for the External URL.

**Shared password**
- The web address will be public and we have no sign-in yet, so protect every page with one shared password from `APP_PASSWORD`, using the browser's built-in password box (HTTP Basic). Any username is accepted.
- Follow the current Next.js docs for where this code belongs in our version.
- If `APP_PASSWORD` is missing, block everything instead of letting people in.
- It applies on my laptop too. I will add `APP_PASSWORD` to `.env.local` myself.
- Real sign-in replaces this later, so keep it in one small file.

**Health check**
- `/api/health` returns a simple OK, without the password and without touching the database. It reveals nothing else.

**Other settings**
- State the Node version in `package.json` so Render uses the same major version as my laptop.
- Ask search engines not to list the site.
- Update `.env.example` and the README.

## Then guide me, one instruction at a time, waiting after each

1. Check that the production build works on my laptop.
2. Check that `.env.local` and all keys are out of git, including past commits.
3. Create a private GitHub repository and push the code. Ask me before you push.
4. Create a Render web service from that repository:
   - same region as `hr-records`
   - build command `npm ci --include=dev && npm run build`, start command `npm run start`
   - health check path `/api/health`
   - environment variables `DATABASE_URL` (the Internal URL) and `APP_PASSWORD`. I enter the values in Render myself.
5. If the deployment fails, ask me for the error text from Render's log, with any keys removed.

Migrations are still run from my laptop, before deploying.

## Do not add

Real sign-in, new pages, tests, or any other service.

## I will verify, on the Render address

1. It asks for the password, and a wrong one is refused.
2. Employees shows the 10 people.
3. I change a designation in Drizzle Studio and refresh. The new value appears.
4. It also works on my phone.
