# Part 5.2: The approved letter goes to the candidate

Approving now also emails the letter. Needs 5.1. Ignore `docs/later`.

## Safety while there is no real sign-in

- New setting `TEST_RECIPIENTS`: a list of my own inboxes. Every email to a candidate is refused, in code, unless the address is on it. If the setting is empty, nothing is sent. This stays until sign-in is built.

## Build

**1. The email is part of what I approve**
- When the agent asks for approval, it also writes the email, following the skill: congratulations, role, start date, letter attached, questions welcome, the reply-by date, and how to accept: reply "I accept". Under 150 words, and no pay in the subject or body.
- Code checks that the name, role and dates match the letter.
- The approval card shows the recipient, subject and full email. The button becomes **Approve and send**. What I see is exactly what is sent; no LLM runs after I press it.

**2. Sending**
- Order: approve and save the final PDF as in 5.1, then send that exact PDF as an attachment to the address on record.
- Refuse unless the letter is `approved`, is the latest version, the PDF's fingerprint matches, and the address is the one I approved.
- After sending: letter `sent`, person `offered`, a `letter_sent` event, and the Gmail message ID and thread ID saved on the letter (new columns).

**3. Never send twice**
- Mark the letter as being sent before calling Gmail. A second click or another tab can't start another send.
- If it's unclear whether the email went out, don't try again automatically. Look in the HR mailbox's Sent folder for that exact email, using a unique message ID or marker we set beforehand. If found, finish the records. If not, show "Not sent" with a **Send again** button.
- If sending clearly fails, the letter stays `approved`, and "Waiting for you" shows a `fix_problem` item with a plain reason.

**4. The Agent page**
- The person's card shows: sent on, reply by, and "Open the letter that was sent".
- Until 6.1, say on the page that replies aren't read yet.

**5. Settings:** `TEST_RECIPIENTS`. Update `.env.example` and the README.

## Do not add

Reading replies, reminders or tests.

## Guide me, then stop

Two people can't share an email address, so help me set up one made-up person for each inbox I own. It is not done until I have checked it on the Render address. Ask me before you push.

## I will verify

1. I press Approve and send. The email arrives once, from the HR mailbox, worded as I approved it, with the right PDF.
2. Employees shows the person as Offered.
3. A double click sends one email.
4. A person whose address isn't on my list is refused.
