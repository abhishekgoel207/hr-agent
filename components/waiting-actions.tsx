"use client";

import { useState } from "react";
import {
  pressAcceptLate,
  pressApprove,
  pressAskForChanges,
  pressCloseProblem,
  pressCloseQuestion,
  pressDecline,
  pressNotYet,
  pressReadAgain,
  pressSendAgain,
  pressSendAnswer,
  pressSuggest,
  pressWordAnswer,
} from "@/app/agent/actions";
import { MAX_COMMENT_LENGTH } from "@/lib/waiting/limits";
import type { WaitingCard } from "@/lib/waiting/waiting-card";
import { mainButton, plainButton } from "./button-styles";
import type { Press } from "./use-press";
import { EmailText } from "./waiting-details";

const row = "flex flex-wrap items-center gap-3";

type LetterActionsProps = { card: WaitingCard; press: Press; onAskForChanges: (comment: string) => void };

export function LetterActions({ card: { id, letter }, press, onAskForChanges }: LetterActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <div className={row}>
        {letter && <button type="button" className={mainButton} onClick={() => press(() => pressApprove(id))}>Approve and send</button>}
        <button type="button" className={plainButton} onClick={() => setIsOpen(!isOpen)}>Ask for changes</button>
      </div>
      {isOpen && (
        <TextForm
          label="What should change?"
          button="Send to the agent"
          onSend={(text) => press(() => pressAskForChanges(id, text), () => onAskForChanges(text))}
        />
      )}
    </>
  );
}

export function ChangeActions({ card: { id, letter }, press }: { card: WaitingCard; press: Press }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <div className={row}>
        {letter && <button type="button" className={mainButton} onClick={() => press(() => pressApprove(id))}>Approve and send</button>}
        <button type="button" className={plainButton} onClick={() => press(() => pressDecline(id))}>Decline</button>
        <button type="button" className={plainButton} onClick={() => setIsOpen(!isOpen)}>Suggest something else</button>
      </div>
      {isOpen && (
        <TextForm
          label="What do you offer instead? If they asked for several things, say something about each. The candidate never sees this text."
          button="Prepare a new version"
          onSend={(text) => press(() => pressSuggest(id, text))}
        />
      )}
    </>
  );
}

type ProblemActionsProps = { id: string; problem: NonNullable<WaitingCard["problem"]>; press: Press };

export function ProblemActions({ id, problem: { canSendAgain, canReadAgain }, press }: ProblemActionsProps) {
  return (
    <div className={row}>
      {canSendAgain && <button type="button" className={mainButton} onClick={() => press(() => pressSendAgain(id))}>Send again</button>}
      {canReadAgain && <button type="button" className={mainButton} onClick={() => press(() => pressReadAgain(id))}>Try again</button>}
      {!canSendAgain && <button type="button" className={plainButton} onClick={() => press(() => pressCloseProblem(id))}>I took care of it</button>}
    </div>
  );
}

export function LateYesActions({ id, press }: { id: string; press: Press }) {
  return (
    <div className={row}>
      <button type="button" className={mainButton} onClick={() => press(() => pressAcceptLate(id))}>Accept it</button>
      <button type="button" className={plainButton} onClick={() => press(() => pressNotYet(id))}>Don&apos;t accept yet</button>
    </div>
  );
}

type QuestionActionsProps = { id: string; question: NonNullable<WaitingCard["question"]>; press: Press };

/** The agent words the answer first. Only the text on the page can be sent. */
export function QuestionActions({ id, question: { draft }, press }: QuestionActionsProps) {
  return (
    <>
      {draft && (
        <div className="mb-3">
          <EmailText title="The email they get" body={draft.body} />
          <button type="button" className={`mt-3 ${mainButton}`} onClick={() => press(() => pressSendAnswer(id, draft.id))}>Send</button>
        </div>
      )}
      <TextForm
        label={draft ? "Or write another answer" : "Your answer. The agent words it kindly, and you see the text before it goes out."}
        button="Word it"
        onSend={(text) => press(() => pressWordAnswer(id, text))}
      />
      <button type="button" className="mt-3 underline" onClick={() => press(() => pressCloseQuestion(id))}>No answer needed</button>
    </>
  );
}

type TextFormProps = { label: string; button: string; onSend: (text: string) => void };

function TextForm({ label, button, onSend }: TextFormProps) {
  const [text, setText] = useState("");
  return (
    <div className="mt-3">
      <label>
        <span className="font-medium">{label}</span>
        <textarea
          rows={3}
          maxLength={MAX_COMMENT_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2"
        />
      </label>
      <button type="button" disabled={!text.trim()} className={`mt-2 ${plainButton}`} onClick={() => onSend(text.trim())}>{button}</button>
    </div>
  );
}
