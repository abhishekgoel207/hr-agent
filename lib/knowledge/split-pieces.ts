import { splitSentences } from "./sentences";
import type { Section, TextBlock } from "./split-sections";

const PIECE_TOKENS = 500;
const OVERLAP_TOKENS = 60;

/** English text has about 4 characters to a token. Close enough for choosing where to split. */
const CHARACTERS_PER_TOKEN = 4;

/** One piece of a policy, ready to embed. */
export type Piece = { sectionTitle: string | null; content: string };

/**
 * Splits a section into pieces of about 500 tokens. Each piece after the first
 * starts by repeating the end of the one before.
 */
export function splitPieces({ title, blocks }: Section): Piece[] {
  const pieces: TextBlock[][] = [];
  let current: TextBlock[] = [];

  for (const block of blocks.flatMap(shorten)) {
    if (current.length > 0 && countTokens([...current, block]) > PIECE_TOKENS) {
      pieces.push(current);
      current = overlap(current[current.length - 1], block);
    }
    current.push(block);
  }
  pieces.push(current);
  return pieces.map((parts) => ({
    sectionTitle: title,
    content: joinLines(parts),
  }));
}

/** Splits a paragraph that is too long for one piece, between sentences. Table rows stay whole. */
function shorten(block: TextBlock): TextBlock[] {
  if (block.type === "row" || countTokens([block]) <= PIECE_TOKENS) {
    return [block];
  }
  const parts: TextBlock[] = [];
  for (const sentence of splitSentences(block.text)) {
    const longer = { ...block, text: (parts.at(-1)?.text ?? "") + sentence };
    if (parts.length > 0 && countTokens([longer]) <= PIECE_TOKENS) {
      parts[parts.length - 1] = longer;
    } else {
      parts.push({ ...block, text: sentence });
    }
  }
  return parts.map((part) => ({ ...part, text: part.text.trimEnd() }));
}

/** The last whole sentences of a piece, up to about 60 tokens. May be nothing. */
function overlap(last: TextBlock, next: TextBlock): TextBlock[] {
  // Table rows make sense alone, because each one names its columns.
  if (last.type === "row" || next.type === "row") return [];
  let end = "";
  for (const sentence of splitSentences(last.text).reverse()) {
    if (countTokens([{ ...last, text: sentence + end }]) > OVERLAP_TOKENS) break;
    end = sentence + end;
  }
  return end.trim() ? [{ ...last, text: end.trim() }] : [];
}

function countTokens(blocks: TextBlock[]): number {
  return Math.ceil(joinLines(blocks).length / CHARACTERS_PER_TOKEN);
}

function joinLines(blocks: TextBlock[]): string {
  return blocks.map(({ text }) => text).join("\n");
}
