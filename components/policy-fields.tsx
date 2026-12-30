import type { DocumentCountry } from "@/lib/context/schema";
import { documentCountryNames } from "@/lib/friendly-names";
import { MAX_TITLE_LENGTH } from "@/lib/knowledge/upload-rules";
import { Choice, inputStyle } from "./choice";

/** What the form says about a file. Empty until someone chooses. */
export type Fields = {
  title: string;
  country: DocumentCountry | "";
};

export const emptyFields: Fields = {
  title: "",
  country: "",
};

type PolicyFieldsProps = {
  fields: Fields;
  onChange: (fields: Fields) => void;
};

/** The title and country of a policy. */
export function PolicyFields({ fields, onChange }: PolicyFieldsProps) {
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
        label="Country"
        value={fields.country}
        names={documentCountryNames}
        onChange={(country) => onChange({ ...fields, country })}
      />
    </div>
  );
}
