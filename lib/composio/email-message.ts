export type Email = { to: string; subject: string; text: string };

/**
 * Packs a plain text email the way Gmail's send call expects it. There is no
 * From line: Gmail fills in the mailbox that sends it.
 */
export function packEmail({ to, subject, text }: Email): string {
  // A line break here could slip in more headers, such as a hidden copy.
  if (/[\r\n]/.test(to)) {
    throw new Error("The address an email goes to can't contain a line break.");
  }

  const message = [
    `To: ${to}`,
    `Subject: ${encodeSubject(subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    ...splitEvery(76, toBase64(text)),
  ].join("\r\n");
  return Buffer.from(message).toString("base64url");
}

/** Headers can only hold plain English letters, so a subject travels encoded, in short pieces. */
function encodeSubject(subject: string): string {
  return splitEvery(10, subject)
    .map((piece) => `=?utf-8?B?${toBase64(piece)}?=`)
    .join("\r\n ");
}

/** Cuts text into pieces without splitting a character in two. */
function splitEvery(length: number, text: string): string[] {
  return text.match(new RegExp(`.{1,${length}}`, "gsu")) ?? [];
}

function toBase64(text: string): string {
  return Buffer.from(text).toString("base64");
}
