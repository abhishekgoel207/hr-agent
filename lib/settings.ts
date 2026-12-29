/** Which of these settings have no value yet. */
export function missingSettings<Name extends string>(names: Name[]): Name[] {
  return names.filter((name) => !readSetting(name));
}

/** A setting's value. Stops with a clear message when it has none. */
export function requireSetting(name: string): string {
  const value = readSetting(name);
  if (!value) {
    throw new Error(
      `${name} is missing. Add it to .env.local, or to the environment variables on Render.`,
    );
  }
  return value;
}

function readSetting(name: string): string | undefined {
  return process.env[name]?.trim();
}
