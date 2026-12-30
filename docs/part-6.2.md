# Part 6.2: The agent handles change requests

The last part of the main onboarding flow. The candidate asks for a change. The agent handles what policy already covers and brings everything else to me. Needs 6.1. Ignore `docs/later`.

## Who decides

| The agent, alone | Me, always |
|---|---|
| Adding existing policy text to the letter, word for word | Pay, or anything about money |
| Correcting the spelling of the candidate's own name | Start date |
| | Any exception to policy, such as extra time off |
| | Role, location, employment type or legal wording |
| | Anything not on the left |

**Code decides which column a new version belongs to, by comparing it with the last version I approved.** The agent's opinion is not enough. If the only differences are policy sections copied by our code, or the spelling of a name, it may go without me. A spelling fix may change only a few letters, never turn it into another person's name. Any other difference needs my button.

## Build

**1. Understanding the request**
- Collect everything asked for in one place, each with the candidate's own words, the current term and the requested one. Set `change_requested`.
- If anything is unclear, ask one short question first.
- If a request mixes both columns, hold the new letter until I decide, so the candidate gets one updated version. Policy questions can still be answered now.

**2. When the agent handles it**
- Draft the new version, run all existing checks, make the PDF, and save it as final with `approval_basis` = existing_policy.
- Send it in the same thread, saying what changed and that this version replaces the earlier one. Record the reason and the policy used. Tell me in Recent activity.

**3. When I decide**
- Tell the candidate we are checking, with no hint about the likely answer.
- Prepare the new letter version and email **before** asking me, so one button settles everything. Keep the proposed terms on that draft only. The employee record doesn't change yet.
- The card under "Waiting for you" shows: their words, current and requested terms side by side, their reason if they gave one, any policy that applies, days left until the accept-by date, the new PDF, and the email. Set `pending_approval`.
- **Approve and send:** in one transaction, update the employee record from the approved terms and approve the letter. Then send as in 5.2.
- **Decline:** the agent tells the candidate kindly that the offer stands as it is, and restates the reply-by date. The person goes back to `offered`, and the last sent letter stays valid.
- **Suggest something else:** I write it in a comment. The agent prepares a new version and asks me again.
- If I decide only some of the requests, the agent prepares a version with those and asks me again.
- A new start date changes the accept-by date. Code recalculates it and refuses one that has already passed.
- My comments are never sent to the candidate or quoted to them.

**4. Versions stay clear**
- When a new version is sent, the earlier one becomes `replaced`, and only the latest can be accepted.
- If the candidate writes again while a request is waiting for me, update the request and ask again. The old buttons stop working.
- If they withdraw the request and clearly accept the letter they already have, close the request, accept that letter, and tell me.
- If they accept an older version after a new one was sent, ask them to confirm the latest.

**5. Negotiating**
- Follow the skill: thank them, stay calm, ask what matters most, and bring all requests to me together. Never pressure them, ask what they earn now, or ask for proof of another offer.
- After 3 rounds of changes, tell me it may be time for a call.

## Do not add

Reminders, deadlines, withdrawing an offer, Inngest or tests.

## Guide me, then stop

It is not done until I have checked it on the Render address. Ask me before you push.

## I will verify, using my own inboxes

1. "Can you add the time off policy to my letter?" The agent sends version 2 without me. Only the policy was added.
2. "Could I have 5 extra days off?" It comes to me. I decline, and the candidate is told kindly that the offer stands.
3. "Could the salary be 26 lakh?" It comes to me with both amounts. The record still shows the old pay. I approve; the new letter arrives and the record is updated.
4. One email asks for a policy addition and a new start date. The candidate gets one updated letter, after my decision.
5. The candidate replies "I accept" to the latest version, and is Accepted.
6. **The whole story once, from "Onboard..." to Accepted, with a new made-up person.**
