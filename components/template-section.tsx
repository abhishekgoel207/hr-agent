import { io } from "next/cache";
import { listConfirmedTemplates, listTemplatesToConfirm } from "@/lib/context/templates";
import { databaseCode } from "@/lib/postgres/errors";
import { TemplateList } from "./template-list";
import { TemplateReview } from "./template-review";

/** The templates that wait for the manager's word, and those in use. */
export async function TemplateSection() {
  await io();
  const templates = await tryToListTemplates();
  // The list of documents below already says when the database can't be reached.
  if (!templates) return null;
  const [toConfirm, confirmed] = templates;

  return (
    <>
      {toConfirm.length > 0 && (
        <TemplateReview
          // Starts again whenever the list changes, so that it always shows what is saved.
          key={toConfirm.map(({ id, understoodFingerprint, letterType }) => `${id}${understoodFingerprint}${letterType}`).join()}
          templates={toConfirm}
        />
      )}
      {confirmed.length > 0 && <TemplateList templates={confirmed} />}
    </>
  );
}

/** Returns nothing if the database can't be reached. */
async function tryToListTemplates() {
  try {
    return await Promise.all([listTemplatesToConfirm(), listConfirmedTemplates()]);
  } catch (error) {
    process.stderr.write(`Couldn't load templates (${databaseCode(error)}).\n`);
  }
}
