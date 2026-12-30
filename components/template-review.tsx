"use client";

import { useState } from "react";
import { confirm, dontUse, readAgain } from "@/app/knowledge/actions";
import type { ConfirmedDetails, Template } from "@/lib/context/templates";
import { documentCountryNames, employmentTypeNames } from "@/lib/friendly-names";
import { googleDocLink } from "@/lib/links";
import { mainButton, plainButton } from "./button-styles";
import { inputStyle } from "./choice";
import { ColorLabel } from "./color-label";
import { useTemplateAction } from "./use-template-action";

const employmentTypes = { either: "Either", ...employmentTypeNames };

/** What the agent made of each new template. Nothing can be used until the manager says it looks right. */
export function TemplateReview({ templates }: { templates: Template[] }) {
  const { isBusy, problem, run } = useTemplateAction();
  const [rows, setRows] = useState(() => templates.map(toRow));
  const change = (id: string, changes: Partial<ConfirmedDetails>) =>
    setRows((all) => all.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  const ready = rows.filter(({ id }) => templates.find((template) => template.id === id)?.letterType);

  return (
    <section className="rounded-lg border border-amber-300 p-4 text-sm sm:p-6">
      <h2 className="text-base font-semibold">Check what the agent understood</h2>
      <p className="mt-1 text-gray-600">
        Correct anything that is wrong. The agent can&apos;t use these templates
        until you press “Looks right”.
      </p>
      <fieldset disabled={isBusy} className="min-w-0">
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left">
            <thead>
              <tr className="border-b border-gray-200 text-gray-600">
                {["Title and type of letter", "Country and state", "Employment type", "Use this when", "Also needs", ""].map((label) => (
                  <th key={label} className="py-2 pr-4 font-medium">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {templates.map((template, index) => (
                <ReviewRow
                  key={template.id}
                  template={template}
                  row={rows[index]}
                  onChange={(changes) => change(template.id, changes)}
                  onRead={() => run(() => readAgain(template.id))}
                  onRemove={() => run(() => dontUse(template.id))}
                />
              ))}
            </tbody>
          </table>
        </div>
        {ready.length > 0 && (
          <button type="button" onClick={() => run(() => confirm(ready))} className={`mt-4 ${mainButton}`}>
            {isBusy ? "Working…" : "Looks right"}
          </button>
        )}
      </fieldset>
      {problem && <p role="alert" className="mt-3 text-red-700">{problem}</p>}
    </section>
  );
}

type ReviewRowProps = {
  template: Template;
  row: ConfirmedDetails;
  onChange: (changes: Partial<ConfirmedDetails>) => void;
  onRead: () => void;
  onRemove: () => void;
};

function ReviewRow({ template, row, onChange, onRead, onRemove }: ReviewRowProps) {
  const { letterType, detailsNeeded, unsureReason, driveFileId } = template;
  const actions = (
    <div className="flex flex-col items-start gap-2 whitespace-nowrap">
      <a href={googleDocLink(driveFileId)} target="_blank" rel="noreferrer" className="font-medium underline">
        Edit in Drive
      </a>
      {!letterType && <button type="button" onClick={onRead} className={plainButton}>Read again</button>}
      <button type="button" onClick={onRemove} className={plainButton}>Don&apos;t use</button>
    </div>
  );
  if (!letterType) {
    return (
      <tr className="border-b border-gray-200 align-top">
        <td className="py-3 pr-4 font-medium wrap-anywhere">{template.title}</td>
        <td colSpan={4} className="py-3 pr-4">
          <ColorLabel color="red">Not read</ColorLabel> {unsureReason}
        </td>
        <td className="py-3">{actions}</td>
      </tr>
    );
  }
  return (
    <tr className="border-b border-gray-200 align-top">
      <td className="w-64 py-3 pr-4">
        <TextBox label="Title" value={row.title} onChange={(title) => onChange({ title })} />
        <TextBox label="Type of letter" value={row.letterType} onChange={(value) => onChange({ letterType: value })} />
        {unsureReason && (
          <p className="mt-2">
            <ColorLabel color="amber">Not sure</ColorLabel> {unsureReason}
          </p>
        )}
      </td>
      <td className="w-40 py-3 pr-4">
        <Options label="Country" value={row.country} names={documentCountryNames} onChange={(country) => onChange({ country })} />
        <TextBox label="State" placeholder="Any state" value={row.state ?? ""} onChange={(state) => onChange({ state })} />
      </td>
      <td className="w-36 py-3 pr-4">
        <Options
          label="Employment type"
          value={row.employmentType ?? "either"}
          names={employmentTypes}
          onChange={(type) => onChange({ employmentType: type === "either" ? null : type })}
        />
      </td>
      <td className="w-64 py-3 pr-4">
        <textarea
          aria-label="Use this when"
          rows={4}
          maxLength={300}
          value={row.useWhen}
          onChange={(event) => onChange({ useWhen: event.target.value })}
          className={inputStyle}
        />
      </td>
      <td className="py-4 pr-4 text-gray-600">{detailsNeeded?.join(", ") || "Nothing else"}</td>
      <td className="py-4">{actions}</td>
    </tr>
  );
}

type TextBoxProps = {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
};

function TextBox({ label, value, placeholder, onChange }: TextBoxProps) {
  return (
    <label className="mb-2 block">
      <span className="text-gray-600">{label}</span>
      <input
        type="text"
        maxLength={200}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputStyle}
      />
    </label>
  );
}

type OptionsProps<Value extends string> = {
  label: string;
  value: Value;
  names: Record<Value, string>;
  onChange: (value: Value) => void;
};

function Options<Value extends string>({ label, value, names, onChange }: OptionsProps<Value>) {
  return (
    <label className="mb-2 block">
      <span className="text-gray-600">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as Value)}
        className={inputStyle}
      >
        {Object.entries<string>(names).map(([option, name]) => (
          <option key={option} value={option}>{name}</option>
        ))}
      </select>
    </label>
  );
}

function toRow(template: Template): ConfirmedDetails {
  const { id, title, country, employmentType, letterType, state, useWhen } = template;
  return { id, title, country, employmentType, state, letterType: letterType ?? "", useWhen: useWhen ?? "" };
}
