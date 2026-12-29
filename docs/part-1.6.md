# Part 1.6: Receive an email through Composio

When a new email reaches the HR mailbox, Composio tells our app on Render. We record that it arrived. Nothing acts on it yet.

Read Composio's current docs first: https://docs.composio.dev/docs/triggers, https://docs.composio.dev/docs/setting-up-triggers/troubleshooting and https://docs.composio.dev/examples/email-triggered-agent.

## Build

**1. A small table, `connection_check`**
- Gmail message ID (unique), Gmail thread ID, sender, subject, sent time, received time (when our app was told). It is temporary and has no link to other tables.
- Never save the email body.

**2. The webhook address: `/api/webhooks/composio`**
- Composio can't type our shared password, so let only this exact address skip it.
- Instead, check Composio's signature against the raw, unchanged request, using their SDK and `COMPOSIO_WEBHOOK_SECRET`. Refuse a bad or missing signature. If the secret isn't set, refuse everything.
- After that, accept only new-Gmail-message events for our own trigger, user ID and connected account. For anything else, answer OK and ignore it.
- Ignore messages sent by the HR mailbox itself.
- Save the row and answer quickly. Saving the same message twice must have no effect.
- If saving fails, answer with an error so Composio can try again.
- Limit the request size. Never log the body, subject, sender or secret.

**3. A setup command: `npm run composio:listen`**
- Registers our Render address as the webhook and creates the Gmail new-message trigger for our connected account. Use the shortest checking interval Composio allows, and tell me what it is.
- The webhook address is shared by the whole Composio project. If a different one is already registered, stop and ask me before replacing it.
- Safe to run again: it must not create a second trigger.
- Write the webhook secret and trigger ID straight into `.env.local`. Do not print the secret.

**4. On `/checks`**
- Show the latest 10 received emails from the database: sender, subject, sent, received, and the delay between them in minutes. Show "Nothing received yet" when empty.

**5. Settings**
- New names: `APP_URL`, `COMPOSIO_WEBHOOK_SECRET`, `COMPOSIO_TRIGGER_ID`. Update `.env.example` and the README.

## Then guide me, one instruction at a time, waiting after each

1. Switch the Render web service to a paid instance, so it doesn't go to sleep.
2. Add `APP_URL` (the Render address) to `.env.local`, then run the migration from my laptop.
3. Deploy the webhook code. Ask me before you push.
4. Run the setup command.
5. Copy the new settings from `.env.local` into Render myself, and wait for it to restart.
6. Test.

## Do not add

Replies, Inngest, Google Drive, AI or tests.

## I will verify, on the Render address

1. I send three emails to the HR mailbox, a few minutes apart. Each one appears once on `/checks`.
2. I press "Send test email". That sent message does not appear in the received list.
3. I note the three delays.
