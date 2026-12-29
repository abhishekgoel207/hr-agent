type MissingSettingsProps = {
  names: string[];
  /** What they are needed for, such as "send a test email". */
  purpose: string;
};

/** Names the settings that have no value yet. */
export function MissingSettings({ names, purpose }: MissingSettingsProps) {
  return (
    <div className="mt-1">
      <p className="text-gray-600">Add these settings to {purpose}:</p>
      <ul className="mt-2 list-disc pl-5">
        {names.map((name) => (
          <li key={name}>
            <code className="text-sm">{name}</code>
          </li>
        ))}
      </ul>
    </div>
  );
}
