import { io } from "next/cache";
import { llmSettings } from "@/lib/ai/settings";
import { missingSettings } from "@/lib/settings";
import {
  TestEmbeddingsButton,
  TestLlmButton,
  TestToolCallButton,
} from "./ai-buttons";
import { MissingSettings } from "./missing-settings";

/** The three AI tests, or the names of the settings they still need. */
export async function AiCheck() {
  // Waits for a real visit, so the settings come from the running app, not from when it was built.
  await io();
  const missing = missingSettings(llmSettings);

  return (
    <section className="rounded-lg border border-gray-200 p-4 sm:p-6">
      <h2 className="font-semibold">Test the AI models</h2>
      {missing.length > 0 ? (
        <MissingSettings names={missing} purpose="test the AI models" />
      ) : (
        <>
          <p className="mt-1 mb-4 text-gray-600">
            Each test sends one fixed text to OpenRouter and costs a little.
          </p>
          <div className="space-y-4">
            <div>
              <TestLlmButton />
            </div>
            <div>
              <TestToolCallButton />
            </div>
            <div>
              <TestEmbeddingsButton />
            </div>
          </div>
        </>
      )}
    </section>
  );
}
