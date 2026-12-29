# Part 1.8: Connect the AI model (OpenRouter)

Prove that the app can use an LLM, that the LLM can call one of our tools, and that we can create embeddings. This is not the HR agent yet. Ignore `docs/later`.

Read the current docs first: https://openrouter.ai/docs/guides/community/vercel-ai-sdk and https://openrouter.ai/docs/guides/features/zdr, and the Vercel AI SDK docs for the version you install. Check that the AI SDK and the OpenRouter provider versions work together.

## Build

**1. AI code, in `lib/ai`**
- Vercel AI SDK with the OpenRouter provider. Server only.
- The LLM is named in `LLM_MODEL`. The embedding model is `openai/text-embedding-3-small`.
- **Every request must require zero data retention.** Set it in the one shared place, so no call can skip it. If a model has no provider that supports it, the request fails with a plain reason. Never fall back to a provider without it.
- Set a time limit and a maximum answer length on every call. Never log prompts or answers.

**2. Choose the LLM with me**
- Before building, show me three current models on OpenRouter that are strong at following instructions and calling tools, and that offer zero data retention. For each: price, one line on why, and your pick. I choose.

**3. On `/checks`: three buttons, each disabled while working**
- **Test LLM:** asks one fixed question and shows the answer.
- **Test tool call:** gives the LLM one read-only tool that returns how many employees are in the database, and asks "How many employees do we have?" Show the answer, and whether the tool was really used. The tool returns only the number, no names or pay.
- **Test embeddings:** shows how many numbers came back. We expect 1536.
- For each, show the time taken and the cost if OpenRouter reports it. If it fails, show a plain reason. Questions are fixed in the code and can't be changed from the page.

**4. Settings**
- New names: `OPENROUTER_API_KEY`, `LLM_MODEL`. Update `.env.example` and the README.

## Then guide me, one instruction at a time, waiting after each

Building the code is only half of this part. It is not done until the live test passes.

1. Set a small spending limit on the OpenRouter key.
2. Add the two settings to `.env.local`.
3. Test on my laptop.
4. Add them in Render, then deploy. Ask me before you push.
5. Do the live test with me.

If embeddings don't work with zero data retention, stop and tell me. Don't switch it off or change the model yourself.

## Do not add

The HR agent, the skill file, chat, document upload, new tables or tests.

## I will verify, on the Render address

1. **Test LLM** answers.
2. **Test tool call** says 10 employees and shows that the tool was used.
3. **Test embeddings** shows 1536.
