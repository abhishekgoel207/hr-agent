/** How the agent names a letter or contract that starts someone's work. */
export const JOINING_LETTER = "Joining letter";

/** The types that can be drafted so far. Any other can be added and understood. */
const draftable = [JOINING_LETTER];

export function canDraftType(letterType: string | null): boolean {
  return draftable.some((type) => type.toLowerCase() === letterType?.trim().toLowerCase());
}
