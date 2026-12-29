# Part 1.5: Send an email through Composio

Connect the separate HR mailbox to Composio, then send one test email from the app.

Read Composio's current docs first (start with https://docs.composio.dev/docs/authentication and https://docs.composio.dev/examples/email-triggered-agent) and use their current recommended TypeScript approach.

## Already done by me

- The HR Google mailbox and a Composio account exist.
- `COMPOSIO_API_KEY` is in `.env.local`.

## Build

**1. Connect the mailbox: `npm run composio:connect`**
- I have not connected Gmail in Composio yet, or I'm not sure it was done correctly. This command must handle both.
- Use one fixed Composio user ID for this app, `hr-agent`, from `COMPOSIO_USER_ID`.
- If no working Gmail connection exists for that user, print Composio's connect link and wait while I approve it in the browser.
- Then ask Gmail, through Composio, which address is connected. It must match `HR_MAILBOX_EMAIL`. If it doesn't, stop and tell me which address was connected, so I can't use my personal mailbox by mistake.
- Print the connected account's ID and tell me to save it as `COMPOSIO_GMAIL_ACCOUNT_ID`.
- Safe to run again: if the right mailbox is already connected, say so and change nothing.
- Ask for the narrowest Gmail permissions that let us send and read mail. Tell me which ones Composio requests before I approve.

**2. Send code, in `lib/composio`**
- One small function that sends an email from that exact connected account. Server only. The API key never reaches the browser.
- It has a time limit, and never retries by itself, so the same email can't go out twice.

**3. A `/checks` page**
- Behind the shared password and not in the menu. We use it to test connections and will remove it later.
- A "Send test email" button. It sends a short fixed message to `TEST_EMAIL` only. The address can't be typed or changed on the page or in the request.
- The button is disabled while sending.
- Show the result: sent or failed, the time, and the message ID or a plain reason. Never show technical errors or keys.

**4. Settings**
- New names: `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID`, `COMPOSIO_GMAIL_ACCOUNT_ID`, `HR_MAILBOX_EMAIL`, `TEST_EMAIL`. Update `.env.example` and the README.
- If one is missing, `/checks` names it. The rest of the app keeps working.

## Then guide me, one instruction at a time, waiting after each

1. Add `COMPOSIO_USER_ID`, `HR_MAILBOX_EMAIL` and `TEST_EMAIL` to `.env.local`.
2. Run the connect command, approve access as the HR mailbox, and save the account ID.
3. Test on my laptop.
4. Add the same five settings in Render, then deploy. Ask me before you push.

## Do not add

Receiving email, Inngest, Google Drive, AI, database tables or tests.

## I will verify

1. On my laptop, the button sends an email. It arrives from the HR mailbox.
2. The same works on the Render address.
