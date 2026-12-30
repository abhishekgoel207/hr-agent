# Part 5.1: I approve a letter, or ask for changes

The agent sends a letter version to me for approval. I decide with buttons. Nothing goes to the candidate yet. Needs 4.4. Ignore `docs/later`.

## The rule that matters most

**Only a button pressed by me can approve a letter, and it approves one exact file.** The agent has no tool that approves. Typing "approved" in the chat only makes the agent point to the button.

## Build

**1. One manager record**
- A command that creates my `manager` row from `MANAGER_NAME` and `MANAGER_EMAIL`. Safe to run again. Real sign-in comes later, so store a `password_hash` value that no password can ever match.
- Until then, every approval is recorded under this one manager.

**2. New tool: `request_approval`**
- Input: the letter version, a one-line summary, and anything unusual.
- Code makes a PDF of that draft, saves it in the drafts folder, and stores its file ID and fingerprint on the `letter` row (new columns). This PDF is what I approve and what will be sent.
- In one transaction: letter becomes `waiting_approval`, person becomes `pending_approval`, and an event is added with `action_needed` and `approve_letter`.
- It refuses if a required detail is missing, the accept-by date has passed, it isn't the latest version, the record no longer matches the letter's terms, or the same request is already waiting.
- The agent asks me before calling it: "Ready for your approval?"

**3. New tool: `notify_manager`**
- Emails `MANAGER_EMAIL` from the HR mailbox. It can never be used to get an approval.
- `request_approval` sends its own alert: who, which version, the accept-by date and a link to the Agent page. No pay in any alert, and no ID in the link that means anything outside the app.
- If the alert fails, the request still stands and the page says the email didn't go out.

**4. On the Agent page**
- **"Waiting for you"** at the top: every open request, oldest first.
- The approval card: name, version, all terms including pay, accept-by date, template used, added policies, what changed since the last version, and "Please check" notes. "Open PDF", **Approve**, and **Ask for changes**, which needs a comment.
- **"Recent activity"** for the chosen person: the latest events in plain words.
- Everything here comes from the database, not from what the LLM said.

**5. When I press a button**
- Check again in code: the request is still open, it is the latest version, the terms still match the record, and the PDF's fingerprint is unchanged. If anything differs, do nothing and tell me to ask for a new approval.
- **Approve:** copy that exact PDF to `Offer letters - final`. Then save status `approved`, `approval_basis` manager, my ID and the time, and close the request.
- **Ask for changes:** letter and person go back to `draft`, my comment is saved, and the agent picks it up in the chat.
- A double click, two open tabs or a retry after a failure must never approve twice or leave things half done.
- While a request is waiting, the person's details can't be changed in the chat. The agent tells me to press "Ask for changes" first.

**6. Settings:** `MANAGER_NAME`. Update `.env.example` and the README.

## Do not add

Emails to candidates, sign-in or tests.

## Guide me, then stop

It is not done until I have checked it on the Render address. Ask me before you push.

## I will verify

1. I ask the agent to send Priya's letter for approval. I get an email, and the request shows under "Waiting for you".
2. Typing "I approve" doesn't approve it. The button does, and the PDF is in the final folder.
3. For another letter, I ask for a change. The agent makes a new version and asks again.
4. An old browser tab showing version 1 can't approve it once version 2 exists.
