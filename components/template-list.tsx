"use client";

import { reviewAgain } from "@/app/knowledge/actions";
import type { Template } from "@/lib/context/templates";
import { documentCountryNames, employmentTypeNames } from "@/lib/friendly-names";
import { googleDocLink } from "@/lib/links";
import { plainButton } from "./button-styles";
import { useTemplateAction } from "./use-template-action";

/** The letter templates that the agent can use. Their wording is edited in Drive. */
export function TemplateList({ templates }: { templates: Template[] }) {
  const { isBusy, problem, run } = useTemplateAction();
  return (
    <section className="rounded-lg border border-gray-200 p-4 text-sm sm:p-6">
      <h2 className="text-base font-semibold">Letter templates in use</h2>
      <p className="mt-1 text-gray-600">
        To change the wording, edit this same file in Drive. A new file added in
        Drive won&apos;t be seen by the agent. Don&apos;t save it as a Google Doc.
      </p>
      <ul className="mt-4 divide-y divide-gray-200">
        {templates.map((template) => (
          <li key={template.id} className="py-4 last:pb-0">
            <p className="font-medium wrap-anywhere">{template.title}</p>
            <p className="mt-1 text-gray-600">{describe(template)}</p>
            <p className="mt-1 wrap-anywhere">{template.useWhen}</p>
            <div className="mt-3 flex items-center gap-4">
              <a
                href={googleDocLink(template.driveFileId)}
                target="_blank"
                rel="noreferrer"
                className="font-medium underline"
              >
                Edit in Drive
              </a>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => run(() => reviewAgain(template.id))}
                className={plainButton}
              >
                Correct these details
              </button>
            </div>
          </li>
        ))}
      </ul>
      {problem && <p role="alert" className="mt-3 text-red-700">{problem}</p>}
    </section>
  );
}

function describe({ letterType, employmentType, country, state, versionNo }: Template): string {
  return [
    letterType,
    [documentCountryNames[country], state].filter(Boolean).join(", "),
    employmentType ? employmentTypeNames[employmentType] : "Any employment type",
    `Version ${versionNo}`,
  ].join(" · ");
}
