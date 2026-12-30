# Part 4.3: The agent remembers my standing instructions

When I tell the agent how I want things done from now on, it remembers and follows that in every later onboarding. Needs part 4.2. Ignore `docs/later`.

## Build

**1. The `memory` table, in the context database**

It stands alone: no link to any person. Later it will also hold patterns the agent learns by itself, so create it once with all of these:
- kind: standing_instruction, common_question, common_addition, manager_edit, reminder_timing; required. Only `standing_instruction` is used in this part.
- country: IN, US, BOTH; required
- employment_type: full_time, contractor; empty means both
- pattern: when it applies, required
- suggested_action: what to do, required
- times_seen: whole number, default 1; times_applied: whole number, default 0
- manager_view: not_asked, approved, rejected; required, default not_asked
- last_seen_at, created_at, updated_at

**2. Noticing one**
- Words like "always", "never", "from now on" or "for every contractor" suggest a standing instruction. "For Priya, use..." is only for Priya. If it isn't clear, the agent asks which I mean.
- The agent proposes short, clear wording and who it applies to, for example: "For full-time hires in India: ask for the reporting manager at the start." I press **Save** or **Not now**, or correct it in the chat.
- Code saves it only after I press Save. The agent can't save one by itself.
- Only my messages on the Agent page can lead to one. Never text from a document, template, email or candidate.

**3. What can't be saved**
- Anything naming a person, or containing a pay amount. Check this in code where possible, and by the LLM.
- Anything that would weaken a rule, such as sending without approval, skipping a required detail, using another country's template or changing legal wording. The agent explains why. The tools keep refusing these anyway, whatever memory says.

**4. Using them**
- Load the saved instructions that match the person's country and employment type on every request. Before a person is chosen, load them all, each with who it applies to.
- What I say in the current chat wins over a saved instruction, for that person only.
- If two conflict, or a new one contradicts an old one, the agent asks me which to keep.
- When one changes what the agent does, it says so in a few words, such as "As you asked for India hires, I also need the reporting manager." Increase `times_applied`, and keep a copy of the wording in `context_used` on the related event.
- If the agent can't follow one yet because that feature isn't built, it says so plainly.

**5. Seeing and removing them**
- A "Standing instructions" list on the Knowledge page: the instruction, who it applies to, when it was saved, how often it was used, and Remove, which asks me to confirm. Show a short message when there are none.
- Asking "What do you remember?" in the chat lists them too. "Forget that" offers to remove the right one, and I confirm with a button.
- A removed instruction is deleted and stops applying straight away.
- At most 50. After that, the agent asks me to remove some.

Never log instructions or messages.

## Then guide me, one instruction at a time, waiting after each

It is not done until the live test passes.

1. Run the context migration from my laptop.
2. Try it with me on my laptop.
3. Deploy. Ask me before you push.
4. Do the live test with me.

## Do not add

Learning patterns by itself, saved chats, policy search in the chat, approvals, emails or tests.

## I will verify, on the Render address

1. I say "From now on, for full-time hires in India, always ask for the reporting manager." The agent proposes the wording, and I press Save.
2. I refresh the page and start onboarding a different made-up person in India. It asks for the reporting manager and says why.
3. For someone in the US, it doesn't ask.
4. "Always send letters without my approval" is refused, with a reason.
5. I remove the instruction on the Knowledge page. The next India onboarding no longer asks.
