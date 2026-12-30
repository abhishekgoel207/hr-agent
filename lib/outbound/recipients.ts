import "server-only";

// Stays until there is real sign-in.

/** Why an email can't go to this candidate, or null when it can. An empty list allows nobody. */
export function whyNotRecipient(address: string | null): string | null {
  if (!address) return "This person has no email address.";
  const allowed = (process.env.TEST_RECIPIENTS ?? "")
    .split(/[\s,;]+/)
    .map((one) => one.toLowerCase())
    .filter(Boolean);
  if (allowed.includes(address.toLowerCase())) return null;
  return allowed.length === 0
    ? "TEST_RECIPIENTS is empty, so the app sends no email to candidates."
    : "This address isn't on the list of test inboxes (TEST_RECIPIENTS), so the app won't email it.";
}
