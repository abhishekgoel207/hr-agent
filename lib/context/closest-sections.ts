import "server-only";
import { and, asc, cosineDistance, eq, inArray, sql } from "drizzle-orm";
import { getContextDb } from ".";
import { document, documentChunk, type DocumentCountry } from "./schema";

/** A piece of a policy, with everything needed to say where it came from. */
export type PolicySection = Awaited<
  ReturnType<typeof findClosestSections>
>[number];

type Search = {
  /** A policy for any one of these is included. */
  countries: DocumentCountry[];
  embedding: number[];
  embeddingModel: string;
  limit: number;
};

/** Compares a question's embedding with every policy in use, closest first. */
export async function findClosestSections({
  countries,
  embedding,
  embeddingModel,
  limit,
}: Search) {
  const distance = cosineDistance(documentChunk.embedding, embedding);

  return getContextDb()
    .select({
      sectionId: documentChunk.id,
      documentId: document.id,
      title: document.title,
      versionNo: document.versionNo,
      country: document.country,
      sectionTitle: documentChunk.sectionTitle,
      content: documentChunk.content,
      // 1 means the same meaning. Close to 0 means unrelated.
      score: sql<number>`(1 - (${distance}))::float8`,
    })
    .from(documentChunk)
    .innerJoin(document, eq(document.id, documentChunk.documentId))
    .where(
      and(
        eq(document.kind, "policy"),
        eq(document.isActive, true),
        eq(document.indexStatus, "ready"),
        inArray(document.country, countries),
        eq(documentChunk.embeddingModel, embeddingModel),
      ),
    )
    .orderBy(asc(distance))
    .limit(limit);
}
