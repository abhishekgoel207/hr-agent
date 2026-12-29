import "server-only";
import { createEmbeddings } from "../ai/create-embeddings";
import { EMBEDDING_MODEL } from "../ai/embedding-model";
import { activatePolicy } from "../context/activate-document";
import type { DocumentIdentity } from "../context/documents";
import { readPolicy } from "./read-policy";
import type { Piece } from "./split-pieces";

type IndexResult = { ok: true } | { ok: false; reason: string };

/** Splits a policy, embeds every piece, saves them together and puts the policy in use. */
export async function indexPolicy(
  documentId: string,
  identity: DocumentIdentity,
  content: Uint8Array,
  onStep: (text: string) => void,
): Promise<IndexResult> {
  onStep("Reading the document…");
  const pieces = await tryToRead(content);
  if (!pieces) return { ok: false, reason: "The app couldn't read this document." };
  if (pieces.length === 0) {
    return {
      ok: false,
      reason: "No text was found in this document. It may only contain pictures.",
    };
  }

  onStep("Preparing its sections for search…");
  const result = await createEmbeddings(
    pieces.map((piece) => textToEmbed(identity.title, piece)),
  );
  if (!result.ok) return result;

  const chunks = pieces.map((piece, index) => ({
    ...piece,
    embedding: result.embeddings[index],
    embeddingModel: EMBEDDING_MODEL,
  }));
  await activatePolicy(documentId, identity, chunks);
  return { ok: true };
}

/** Returns nothing if the file is damaged. */
async function tryToRead(content: Uint8Array): Promise<Piece[] | undefined> {
  try {
    return await readPolicy(content);
  } catch (error) {
    // Only the kind of error, because its message could repeat the document.
    const kind = error instanceof Error ? error.name : "Unknown problem";
    process.stderr.write(`Couldn't read an uploaded document. ${kind}\n`);
  }
}

/** Adds the title and headings, so that each piece makes sense alone. */
function textToEmbed(title: string, { sectionTitle, content }: Piece): string {
  return [title, sectionTitle, content].filter(Boolean).join("\n");
}
