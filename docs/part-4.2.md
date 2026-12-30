# Part 4.2: The agent drafts letters from any template (revised)

**This replaces the earlier version of 4.2, which used fixed fields such as `{{start_date}}`.** Uncommitted work from that version is in this folder. First compare it with this file, then show me a short plan of what you keep, change and remove. Keep what still fits: the templates folder, live reading from Drive, letter versions and the record card.

## The idea

I add letter templates as they are: with blanks, brackets, underscores, fields, or a sample person's details still in them. I prepare nothing, and I don't repeat a setup for each type of letter. **The agent reads each template, understands what it is for and what has to be filled in, chooses the right one, asks me for anything it lacks, and drafts the letter.** Adding a new type of letter must need no code change.

| The agent (LLM) decides | Code guarantees |
|---|---|
| What a template is for and who it suits | Templates are read from Drive, current content, every time |
| Which template fits this person, and why | Never a template for another country or employment type |
| Which places in the text must be filled, and with what | Only those places change; the rest of the wording stays exactly the same |
| What is missing, and how to ask me | Every value comes from the record or from my answers, never invented |
| Whether the finished letter reads correctly | Each letter records the template version and values used |

## Build

**1. Adding templates**
- On the Knowledge page, I can select several Word files at once. For templates, I don't enter a title, country or type.
- They go to the Drive folder `Joining letter templates`, shared with `MANAGER_EMAIL` as an editor. I edit them there. Keep the narrow Drive permission.
- The agent reads each one and works out: title, type of letter, country and state if any, employment type, a one-line "use this when", and the details it needs. It gives a reason when unsure.
- Show all results in one table with a single "Looks right" button. I can correct any row. A template can't be used until I confirm it.
- Relax the database rule that every template must have an employment type, since some suit both. Save the agent's understanding on the `document` row, with a fingerprint of the file it was based on.

**2. Reading a template: always the latest version**
- Download the current file from Drive for every draft. The saved understanding is only a head start, never a copy of the text.
- If the fingerprint has changed, the agent reads the template again before using it. If its purpose, country or employment type now looks different, it asks me to confirm. Otherwise it just tells me the template changed since last time.

**3. Finding what to fill in**
- The agent returns a structured plan, checked by code. Each entry has: the exact text to replace, where it is, what it means, and its source: a record detail, something I told it, or a date worked out by code.
- It must catch sample details left in a template (a sample name, company role, salary or date), everywhere they appear, including tables, headers and footers.
- Code writes the values, formats amounts the local way ("INR 24,00,000", "USD 120,000") and dates ("March 1, 2027"), and keeps the Word formatting, even when a blank is split across several pieces of formatted text.
- The agent never rewrites, adds or removes wording. If a clause doesn't seem to fit this person, it leaves it and tells me.
- If the template needs details that aren't in our record, such as reporting manager, probation period or working hours, it asks me for all of them in one message. Save the answers in the letter's `terms`, clearly marked as given by me, and reuse them in later versions of that person's letter.

**4. The agent's tools**
- `list_templates`: confirmed templates with their summary and last edited time.
- `read_template`: the current text of one template, from Drive.
- `create_offer_letter`: takes the person, the template, why it was chosen, the plan and my extra answers. Replaces the version built earlier.

`create_offer_letter` saves the draft as a Google Doc in `Offer letters - drafts`, adds the `letter` row and a `letter_drafted` event with the reason for the template choice, and marks an earlier draft `replaced`. If nothing has changed since the last draft, it returns that one. It refuses, with a plain reason, when:
- a required record detail is missing, the accept-by date has passed, or the person's status is not `draft`
- the template isn't confirmed, or is for another country or employment type
- the file changed after the agent read it
- a planned piece of text can't be found exactly, or a value matches neither the record nor what I said

**5. Checks before I see the draft**
- Code compares the letter with the template. If anything changed outside the plan, it stops.
- Then a separate LLM call, which hasn't seen the plan, reads the finished letter beside the person's details. It looks for leftover blanks or sample details, a wrong name, amount, currency or date, and clauses that don't fit this person.
- The agent fixes a filling mistake and checks once more. Anything else it reports to me under "Please check". It never hides a problem or claims the letter is legally correct.

**6. In the chat**
- Before drafting, the agent says which template it will use and why, and asks me to go ahead. If two fit equally well, it asks which. If none fits, it says so and never adapts another country's template.
- Afterwards it gives the link, the terms, the template and its last edited date, and anything to check.
- The record card shows the latest letter: version, status and "Open draft".
- Give drafting its own time and output limits, since letters are long, and show progress in plain words.

**7. For now, only joining letters are drafted.** Other types, such as salary increase or relieving letters, can be added and understood, but the agent says it can't draft them yet. Keep reading, planning, filling and checking independent of the letter type, so those can be added later without redoing this.

Never log template text, letters, names or pay.

**Keep the model in `LLM_MODEL` as it is. Don't suggest or switch to another one.** If it misses blanks or sample details, improve how it works: read long letters section by section, give clearer instructions, and rely on the code checks and the second reading.

## Then guide me, one instruction at a time, waiting after each

It is not done until the live test passes.

1. I add all my sample templates at once, unchanged, and check the table.
2. Draft one full-time and one contractor letter on my laptop. I compare each with its template.
3. Add any new settings in Render, run the migration, then deploy. Ask me before you push.
4. Do the live test with me.

## Do not add

Approval buttons, sending, status changes, policy search in the chat, or tests.

## I will verify, on the Render address

1. I add my templates together, without preparing them. The agent describes each one correctly.
2. For Priya, it chooses the India full-time template and says why. Every detail is right and no sample details are left.
3. For a contractor, it chooses a different template and asks me for what that one needs.
4. I change a sentence in a template in Drive and ask for a new draft. The new version has my sentence, with no other step from me.
5. I add a new template with a completely different layout. It works with no code change.
6. Someone with no suitable template gets a clear explanation, not the wrong letter.
