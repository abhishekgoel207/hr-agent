"use client";

import {
  testEmbeddings,
  testLlm,
  testToolCall,
} from "@/app/checks/ai-actions";
import { AiResultDetails } from "./ai-result-details";
import { CheckButton, type CheckResult } from "./check-button";

const EXPECTED_NUMBERS = 1536;

export function TestLlmButton() {
  return (
    <CheckButton
      label="Test LLM"
      busyLabel="Asking…"
      run={() => tryCheck(checkLlm)}
    />
  );
}

export function TestToolCallButton() {
  return (
    <CheckButton
      label="Test tool call"
      busyLabel="Asking…"
      run={() => tryCheck(checkToolCall)}
    />
  );
}

export function TestEmbeddingsButton() {
  return (
    <CheckButton
      label="Test embeddings"
      busyLabel="Creating…"
      run={() => tryCheck(checkEmbeddings)}
    />
  );
}

async function checkLlm(): Promise<CheckResult> {
  const result = await testLlm();
  return {
    passed: result.ok,
    label: result.ok ? "Answered" : "Failed",
    time: result.time,
    details: (
      <AiResultDetails
        lines={[result.ok ? result.answer : result.reason]}
        seconds={result.seconds}
        cost={result.ok ? result.cost : null}
      />
    ),
  };
}

async function checkToolCall(): Promise<CheckResult> {
  const result = await testToolCall();
  // From the app's record of what ran, not from what the LLM says.
  const toolUse = result.ok ? result.toolUses[0] : undefined;
  const toolLine = toolUse
    ? `Tool used: yes, it returned ${toolUse.output}.`
    : "Tool used: no.";

  return {
    passed: toolUse !== undefined,
    label: toolUse ? "Tool used" : result.ok ? "Tool not used" : "Failed",
    time: result.time,
    details: (
      <AiResultDetails
        lines={result.ok ? [result.answer, toolLine] : [result.reason]}
        seconds={result.seconds}
        cost={result.ok ? result.cost : null}
      />
    ),
  };
}

async function checkEmbeddings(): Promise<CheckResult> {
  const result = await testEmbeddings();
  const passed = result.ok && result.count === EXPECTED_NUMBERS;
  const line = result.ok
    ? `${result.count} numbers came back. We expect ${EXPECTED_NUMBERS}.`
    : result.reason;

  return {
    passed,
    label: passed ? "Created" : result.ok ? "Wrong size" : "Failed",
    time: result.time,
    details: (
      <AiResultDetails
        lines={[line]}
        seconds={result.seconds}
        cost={result.ok ? result.cost : null}
      />
    ),
  };
}

/** Also covers losing touch with the app itself, for example while it restarts. */
async function tryCheck(
  check: () => Promise<CheckResult>,
): Promise<CheckResult> {
  try {
    return await check();
  } catch {
    return {
      passed: false,
      label: "Failed",
      time: new Date().toISOString(),
      details: "The app didn't answer. Reload the page and try again.",
    };
  }
}
