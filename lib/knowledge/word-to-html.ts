import mammoth from "mammoth";

const styleMap = [
  "p[style-name='Title'] => h1.title:fresh",
  // The table of contents. Its styles are named "TOC Heading", "TOC 1" and so on.
  "p[style-name^='TOC '] => !",
  "p[style-name='Table of Figures'] => !",
  "p[style-name='Heading 7'] => h6:fresh",
  "p[style-name='Heading 8'] => h6:fresh",
  "p[style-name='Heading 9'] => h6:fresh",
];

/**
 * Turns a Word file into HTML that keeps its headings, lists and tables. Page
 * headers and footers are never included. The result is only read by the code
 * in this folder. It isn't cleaned, so never show it on a page.
 */
export async function wordToHtml(content: Uint8Array): Promise<string> {
  const { value } = await mammoth.convertToHtml(
    { buffer: Buffer.from(content) },
    {
      styleMap,
      includeEmbeddedStyleMap: false,
      // Leaves pictures out, so they take no memory.
      convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
    },
  );
  return value;
}
