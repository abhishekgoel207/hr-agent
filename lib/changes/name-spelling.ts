const MAX_LETTERS = 2;

/** Whether one name is only the other one spelled right: the same number of words, and at most two letters changed. */
export function isSpellingFix(before: string, after: string): boolean {
  const [old, now] = [toWords(before), toWords(after)];
  if (old.length !== now.length || before === after) return false;
  const changes = old.map((word, index) => countChanges(word, now[index]));
  // In a short name, even one letter can make another name out of it.
  const areSmall = changes.every((count, index) => count === 0 || count <= Math.floor(old[index].length / 3));
  return areSmall && changes.reduce((sum, count) => sum + count, 0) <= MAX_LETTERS;
}

function toWords(name: string): string[] {
  return name.trim().toLowerCase().split(/\s+/);
}

/** How many letters must be added, removed or replaced to turn one word into the other. */
function countChanges(one: string, other: string): number {
  let row = [...Array(other.length + 1).keys()];
  for (let i = 1; i <= one.length; i++) {
    const next = [i];
    for (let j = 1; j <= other.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (one[i - 1] === other[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[other.length];
}
