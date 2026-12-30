/**
 * The agent refers to a section with a letter. A number would be easy to mix up
 * with the policy's own headings, such as "6. Local schedule".
 */
export function toLetter(number: number): string {
  const rest = (number - 1) % 26;
  const before = Math.floor((number - 1) / 26);
  return (before > 0 ? toLetter(before) : "") + String.fromCharCode(65 + rest);
}

/** Returns NaN for anything that isn't a letter, which no section matches. */
export function fromLetter(letter: string): number {
  const letters = letter.trim().toUpperCase();
  if (!/^[A-Z]{1,2}$/.test(letters)) return NaN;
  return [...letters].reduce((total, one) => total * 26 + one.charCodeAt(0) - 64, 0);
}
