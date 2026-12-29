export const inputStyle =
  "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 disabled:bg-gray-100";

type ChoiceProps<Value extends string> = {
  label: string;
  value: Value | "";
  /** Each value and how it is worded. */
  names: Record<Value, string>;
  onChange: (value: Value) => void;
};

/** A required list to choose from. Nothing is chosen at first. */
export function Choice<Value extends string>({
  label,
  value,
  names,
  onChange,
}: ChoiceProps<Value>) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <select
        required
        value={value}
        onChange={(event) => onChange(event.target.value as Value)}
        className={inputStyle}
      >
        <option value="" disabled>
          Choose…
        </option>
        {Object.entries<string>(names).map(([option, name]) => (
          <option key={option} value={option}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
