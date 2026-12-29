# Part 3.3: Search policies by meaning

Find the policy sections that best answer a question. The HR agent will use this same search in step 4. For now I try it from the Knowledge page. Ignore `docs/later`.

## Build

**1. One search function, in `lib/knowledge`**
- Input: a question and a country (IN or US). Both are required, so nobody can search without choosing a country.
- Search only active policies that are ready, for that country or for Both. Filter in the database query itself, not afterwards. Never return templates, replaced versions or the other country's policies.
- Use the same embedding model as the stored sections, and compare only sections made with that model.
- Exact cosine search with pgvector. Return the best 5, closest first.
- For each result return: document title, version, country, section path, full section text, match score and the document ID. The agent will need these to say where an answer came from.
- Drop weak matches below a minimum score, kept in one clearly named place. If nothing is left, return an empty list. A clear "nothing found" is better than a wrong policy.
- Return the sections as they are. Do not have the LLM write an answer in this part.
- Questions up to 500 characters. Never log the question or the results.

**2. "Try a question" on the Knowledge page**
- Below the document list: a question box, a country choice with nothing preselected, and a Search button that is disabled while working.
- Show each result with its document, section, country, score and text. Long text is shortened with "Show more".
- If nothing matches: "No policy covers this." If the search fails, show a plain message that is clearly different from "nothing matches".

**3. Set the minimum score with me**
- Run about 10 questions against my real documents: some that the policies clearly answer, in different words from the policy, and some they clearly don't cover, such as "Can I bring my horse to work?".
- Show me a short table: question, best section, score. Suggest a minimum score that keeps the good matches and drops the unrelated ones, and let me decide.
- If a good answer is ranked low or missing, tell me why (for example, a bad split) before changing anything.

## Then guide me, one instruction at a time, waiting after each

It is not done until the live test passes.

1. Set the minimum score with me, on my laptop.
2. Deploy. Ask me before you push.
3. Do the live test with me.

## Do not add

The HR agent, chat, written answers, new tables, a vector index or tests.

## I will verify, on the Render address

1. "How much time off do I get?" finds the right section of the time off policy first.
2. A question in different words from the policy, such as "Can I work a second job?", finds the right section.
3. The same question for India and for the US never shows a policy marked for the other country.
4. "Can I bring my horse to work?" says no policy covers it.
