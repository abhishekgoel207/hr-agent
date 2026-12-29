import {
  integer,
  pgTable,
  text,
  unique,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { createdAt, id, notBlank } from "../../postgres/columns";
import { document, documentCountry } from "./document";

/**
 * One searchable piece of a policy. There is no vector index on purpose: with
 * this few documents, an exact search is fast and more accurate.
 */
export const documentChunk = pgTable(
  "document_chunk",
  {
    id: id(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => document.id, { onDelete: "cascade" }),
    chunkNo: integer("chunk_no").notNull(),
    sectionTitle: text("section_title"),
    content: text("content").notNull(),
    country: documentCountry("country").notNull(),
    embedding: vector("embedding", { dimensions: 1536 }).notNull(),
    embeddingModel: text("embedding_model").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique("document_chunk_document_id_chunk_no_unique").on(
      table.documentId,
      table.chunkNo,
    ),
    notBlank(table.content),
    notBlank(table.embeddingModel),
  ],
);
