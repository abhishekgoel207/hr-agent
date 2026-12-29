import type { DocumentCountry, DocumentKind } from "@/lib/context/schema";
import type { EmploymentType } from "@/lib/db/schema";
import {
  documentCountryNames,
  documentKindNames,
  employmentTypeNames,
} from "@/lib/friendly-names";
import { MAX_TITLE_LENGTH } from "@/lib/knowledge/upload-rules";
import { Choice, inputStyle } from "./choice";

/** What the form says about a file. Empty until someone chooses. */
export type Fields = {
  title: string;
  kind: DocumentKind | "";
  country: DocumentCountry | "";
  employmentType: EmploymentType | "";
};

export const emptyFields: Fields = {
  title: "",
  kind: "",
  country: "",
  employmentType: "",
};

type UploadFieldsProps = {
  fields: Fields;
  onChange: (fields: Fields) => void;
};

/** Title, kind and country, plus the employment type for templates. */
export function UploadFields({ fields, onChange }: UploadFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm sm:col-span-2">
        <span className="font-medium">Title</span>
        <input
          type="text"
          required
          pattern=".*\S.*"
          title="Type a title."
          maxLength={MAX_TITLE_LENGTH}
          value={fields.title}
          onChange={(event) => onChange({ ...fields, title: event.target.value })}
          className={inputStyle}
        />
      </label>
      <Choice
        label="Kind"
        value={fields.kind}
        names={documentKindNames}
        onChange={(kind) => onChange({ ...fields, kind })}
      />
      <Choice
        label="Country"
        value={fields.country}
        names={documentCountryNames}
        onChange={(country) => onChange({ ...fields, country })}
      />
      {fields.kind === "template" && (
        <Choice
          label="Employment type"
          value={fields.employmentType}
          names={employmentTypeNames}
          onChange={(employmentType) => onChange({ ...fields, employmentType })}
        />
      )}
    </div>
  );
}
