export type Email = {
  to: string;
  subject: string;
  text: string;
  /** Travels hidden inside the email, so that it can be found again in the Sent folder. */
  marker?: string;
  /** The email it answers, by the ID that mail programs use. */
  inReplyTo?: string | null;
  attachment?: { name: string; type: string; content: Uint8Array };
};

export const MARKER_HEADER = "X-HR-Agent-Id";

/** Packs a plain text email the way Gmail's send call expects it. */
export function packEmail(email: Email): string {
  return Buffer.from(writeEmail(email)).toString("base64url");
}

/** Writes an email as it travels. There is no From line: Gmail fills in the mailbox that sends it. */
export function writeEmail({ to, subject, text, marker, inReplyTo, attachment }: Email): string {
  // A line break here could slip in more headers, such as a hidden copy.
  if ([to, marker, inReplyTo].some((value) => value && /[\r\n]/.test(value))) {
    throw new Error("An email's address or ID can't contain a line break.");
  }
  const headers = [
    `To: ${to}`,
    `Subject: ${encodeSubject(subject)}`,
    ...(marker ? [`${MARKER_HEADER}: ${marker}`] : []),
    ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`, `References: ${inReplyTo}`] : []),
    "MIME-Version: 1.0",
  ];
  const words = [
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    ...splitEvery(76, toBase64(text)),
  ];
  if (!attachment) return [...headers, ...words].join("\r\n");

  const border = `hr-agent-${marker ?? "message"}`;
  return [
    ...headers,
    `Content-Type: multipart/mixed; boundary="${border}"`,
    "",
    `--${border}`,
    ...words,
    `--${border}`,
    `Content-Type: ${attachment.type}`,
    `Content-Disposition: attachment; filename*=UTF-8''${encodeURIComponent(attachment.name).replaceAll("'", "%27")}`,
    "Content-Transfer-Encoding: base64",
    "",
    ...splitEvery(76, Buffer.from(attachment.content).toString("base64")),
    `--${border}--`,
    "",
  ].join("\r\n");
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
