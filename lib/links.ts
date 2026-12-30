/** Opens a Google Doc, or a Word file in Google's editor. */
export function googleDocLink(fileId: string): string {
  return `https://docs.google.com/document/d/${encodeURIComponent(fileId)}/edit`;
}
