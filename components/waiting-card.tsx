"use client";

import type { WaitingCard as Card } from "@/lib/waiting/waiting-card";
import { ColorLabel } from "./color-label";
import { ChangeActions, LateYesActions, LetterActions, ProblemActions, QuestionActions } from "./waiting-actions";
import { ChangeRequests, LetterToApprove } from "./waiting-details";
import { LocalTime } from "./local-time";
import { usePress } from "./use-press";

const typeNames: Partial<Record<Card["type"], string>> = {
  approve_letter: "Approve a letter",
  approve_change: "Decide a change",
  fix_problem: "Problem",
  late_acceptance: "Late yes",
  answer_question: "Question",
};

type WaitingCardProps = {
  card: Card;
  onChoose: () => void;
  onDone: (note: string) => void;
  onAskForChanges: (comment: string) => void;
};

/** One item that waits for the manager, with its buttons. */
export function WaitingCard({ card, onChoose, onDone, onAskForChanges }: WaitingCardProps) {
  const { type, name, askedAt, summary, letter, request, change, problem: broken, lateYes, question } = card;
  const { isBusy, problem, press } = usePress(onDone);

  return (
    <article className="rounded-lg border border-amber-300 p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <ColorLabel color={type === "fix_problem" ? "red" : "amber"}>{typeNames[type] ?? "Waiting"}</ColorLabel>
        <button type="button" onClick={onChoose} className="font-semibold underline wrap-anywhere">{name}</button>
        <span className="text-gray-600"><LocalTime time={askedAt} /></span>
      </div>
      <p className="mt-2 wrap-anywhere">{request?.summary ?? summary}</p>
      {request?.unusual && <p className="mt-1 wrap-anywhere"><strong>Unusual:</strong> {request.unusual}</p>}
      {card.isAlertMissing && <p className="mt-1 text-red-700">The email telling you about this didn&apos;t go out.</p>}

      {change && <ChangeRequests change={change} />}
      {letter && <LetterToApprove letter={letter} />}
      {broken && <p className="mt-2 wrap-anywhere text-gray-600">{broken.reason}</p>}
      {lateYes && (
        <p className="mt-2 wrap-anywhere">
          They wrote: “{lateYes.words}”{lateYes.acceptBy && ` The accept-by date was ${lateYes.acceptBy}.`}
        </p>
      )}
      {question && (
        <>
          <p className="mt-2 wrap-anywhere">They wrote: “{question.words}”</p>
          <p className="mt-1 wrap-anywhere text-gray-600">{question.why}</p>
        </>
      )}

      {problem && <p role="alert" className="mt-3 text-red-700">{problem}</p>}
      <fieldset disabled={isBusy} className="mt-3 min-w-0">
        {type === "approve_letter" && <LetterActions card={card} press={press} onAskForChanges={onAskForChanges} />}
        {type === "approve_change" && <ChangeActions card={card} press={press} />}
        {broken && <ProblemActions id={card.id} problem={broken} press={press} />}
        {lateYes && <LateYesActions id={card.id} press={press} />}
        {question && <QuestionActions key={question.draft?.id} id={card.id} question={question} press={press} />}
      </fieldset>
      {isBusy && <p role="status" className="mt-2 animate-pulse text-gray-600">Working… this can take a few minutes.</p>}
    </article>
  );
}
