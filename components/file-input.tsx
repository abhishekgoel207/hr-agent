import type { Ref } from "react";

type FileInputProps = {
  label: string;
  multiple?: boolean;
  onChange: (files: File[]) => void;
  ref?: Ref<HTMLInputElement>;
};

/** Chooses one or more Word files. */
export function FileInput({ label, multiple, onChange, ref }: FileInputProps) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <input
        ref={ref}
        type="file"
        accept=".docx"
        required
        multiple={multiple}
        onChange={(event) => onChange([...(event.target.files ?? [])])}
        className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-solid file:border-gray-300 file:bg-white file:px-3 file:py-2 file:font-medium"
      />
    </label>
  );
}
