import { readBlocks } from "./read-blocks";
import { splitPieces, type Piece } from "./split-pieces";
import { splitSections } from "./split-sections";
import { wordToHtml } from "./word-to-html";

/** Reads a Word file and splits it into pieces that can be searched. Empty if it has no text. */
export async function readPolicy(content: Uint8Array): Promise<Piece[]> {
  const html = await wordToHtml(content);
  return splitSections(readBlocks(html)).flatMap(splitPieces);
}
