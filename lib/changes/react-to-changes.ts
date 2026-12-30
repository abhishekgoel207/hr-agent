import "server-only";
import { setStatus } from "../db/actions";
import { countRounds } from "../db/reply-events";
import { say, type Reaction, type ReplyContext } from "../replies/reply-context";
import type { ReplyItem } from "../replies/understand-reply";
import { wording } from "../replies/wording";
import { askManager } from "./ask-manager";
import { isForAgent, mergeRequests } from "./change-request";
import { findOpenChange } from "./open-change";
import { prepareVersion } from "./prepare-version";
import { readRequest } from "./read-requests";
import { prepareToSendAlone } from "./send-alone";

const MANY_ROUNDS = 3;

/** Handles everything a reply asks to change, together with what is still open from before. */
export async function reactToChanges(context: ReplyContext, items: ReplyItem[], reaction: Reaction): Promise<void> {
  const { person, letter: sent, text, replyTo } = context;
  const open = await findOpenChange(person.id);
  const fresh = await Promise.all(
    items.map(({ words, change }) =>
      readRequest({ words, change: change ?? { kind: "other", what: "Something else", requested: words.slice(0, 300) } }, person, text),
    ),
  );
  // What they were asked about before is replaced by their answer, also if it has another form.
  const earlier = (open?.requests ?? []).filter((old) => !(old.question && fresh.some(({ kind }) => kind === old.kind)));
  const requests = mergeRequests(earlier, fresh);
  reaction.asksForChange = true;

  const unclear = fresh.find(({ question }) => question !== null);
  // One question, once. If it stays unclear, the manager decides what to do.
  if (unclear?.question && !open) {
    reaction.pendingRequests = requests;
    reaction.saves.push((tx) => setStatus(tx, person.id, "change_requested"));
    return say(reaction, `Thank you for telling us. We have one question first: ${unclear.question}`, "Something in the request was missing.");
  }

  const isAllForAgent = requests.every(isForAgent);
  const prepared = await prepareVersion(person, sent, requests);
  if (isAllForAgent && prepared.ok) {
    const alone = await prepareToSendAlone({ person, sent, letter: prepared.letter, requests, replyTo, isRestDeclined: false });
    if (alone.ok) {
      reaction.saves.push(async (tx) => [await alone.save(tx)]);
      return;
    }
  }

  const round = (await countRounds(person.id)) + 1;
  const save = await askManager({ person, sent, requests, replyTo, prepared, round, isRestDeclined: false });
  reaction.saves.push(async (tx) => void (await save(tx)));
  const { name } = sent.terms.fromRecord;
  reaction.alerts.push(`${name} asked for a change to the joining letter. It is waiting for your decision.`);
  if (round >= MANY_ROUNDS) reaction.alerts.push(`This is round ${round} of changes. It may be time for a call.`);
  say(reaction, wording.checking, "They asked for something that the manager decides.");
}
