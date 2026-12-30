# Part 4.4: The agent uses company policies

The agent answers my policy questions in the chat, and adds existing policy text to a letter when I ask. Needs 4.3. Ignore `docs/later`.

## Build

**1. New tool: `search_policy`**
- Uses the search from part 3.3 with its minimum score. Input: a question and a country. When a person is chosen, code sets the country from their record.
- Returns the matching sections with policy title, version, section path and text, or says that nothing matches.

**2. Answering**
- Answer only from the sections returned, and name the policy and section. If they don't answer the question, say no policy covers it. Never fill the gap from general knowledge.
- If two sections disagree, show both and ask me.
- If I ask without a person or country, ask which country, unless the policy covers both.

**3. Adding policy text to a letter**
- When I ask, or a standing instruction says so, the agent proposes the exact sections. After my OK it drafts a new version.
- Add them at the end under "Company policies", each with its policy title and section. The letter's own wording stays unchanged.
- **Code copies the text word for word from the original Word document in Drive**, with its lists and tables. Not from the search pieces, which overlap, and never from the LLM.
- Refuse a policy that isn't active, isn't ready, or is for another country.
- Save in the letter's `terms` which policy, version and sections were added, and keep them in later versions unless I remove them. If a policy has a newer version since, tell me and use the new one only after my OK.
- Extend the check that compares a letter with its template, so these sections are the only extra text allowed.

**4. Record it**
- Adding policy text saves a `decision` event, with the sections used in `context_used`. Ordinary questions don't need an event.

## Do not add

Approvals, emails, new tables or tests.

## Guide me, then stop

It is not done until I have checked it on the Render address. Ask me before you push.

## I will verify

1. "How much time off do full-time hires in India get?" gives an answer with the policy and section.
2. "Can they bring a horse to work?" says no policy covers it.
3. "Add the time off policy to Priya's letter" makes a new version. The text matches the policy exactly and the rest of the letter is unchanged.
4. It refuses to add a US-only policy to a letter for India.
