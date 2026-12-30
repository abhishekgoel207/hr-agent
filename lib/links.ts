/** Opens a file that isn't a document, such as a PDF. */
export function driveFileLink(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}

/** Opens a conversation in the HR mailbox. The browser must be signed in to that mailbox. */
export function threadLink(threadId: string): string {
  return `https://mail.google.com/mail/#all/${encodeURIComponent(threadId)}`;
}

/** Opens a Google Doc, or a Word file in Google's editor. */
export function googleDocLink(fileId: string): string {
  return `https://docs.google.com/document/d/${encodeURIComponent(fileId)}/edit`;
}
