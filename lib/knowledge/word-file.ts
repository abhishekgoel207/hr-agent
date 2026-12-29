import JSZip from "jszip";

const WORD_CONTENT =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";

/**
 * Whether a file really is a .docx, whatever its name says. A .docx is a zip
 * file with a list inside that says it holds a Word document. Old .doc files,
 * templates, files with macros and files with a password don't pass.
 */
export async function isWordFile(content: Uint8Array): Promise<boolean> {
  try {
    const zip = await JSZip.loadAsync(content);
    const types = await zip.file("[Content_Types].xml")?.async("string");
    return types?.includes(`"${WORD_CONTENT}"`) ?? false;
  } catch {
    return false;
  }
}
