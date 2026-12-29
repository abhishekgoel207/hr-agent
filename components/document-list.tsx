import { inspect } from "node:util";
import { io } from "next/cache";
import { listDocuments } from "@/lib/context/documents";
import { DocumentTable } from "./document-table";
import { EmptyMessage } from "./empty-message";

/** Reads the uploaded documents and shows them, or a short message when it can't. */
export async function DocumentList() {
  // Waits for a real visit, so nothing below is saved into the page when the app is built.
  await io();
  const documents = await tryToListDocuments();

  if (!documents) {
    return (
      <EmptyMessage>
        {"We can't load documents right now. Please try again."}
      </EmptyMessage>
    );
  }
  if (documents.length === 0) {
    return <EmptyMessage>Nothing here yet</EmptyMessage>;
  }
  return <DocumentTable documents={documents} />;
}

/** Returns nothing if the database can't be reached. */
async function tryToListDocuments() {
  try {
    return await listDocuments();
  } catch (error) {
    // Terminal only. In development, console.error would also reach the browser.
    process.stderr.write(`Couldn't load documents: ${inspect(error)}\n`);
  }
}
