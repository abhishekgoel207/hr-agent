import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { findPolicy, listPolicies, type Policy } from "../context/policies";
import type { EmployeeRecord } from "../db/employee-record";
import { findLatestLetter } from "../db/letters";
import { countryNames, documentCountryNames } from "../friendly-names";
import { searchAllCountries, searchPolicies } from "../knowledge/search-policies";
import { MAX_QUESTION_LENGTH } from "../knowledge/search-rules";
import { chooseSections, openPolicy, type OpenPolicy } from "../policies/open-policy";
import { fromLetter, toLetter } from "../policies/section-letter";
import { isConfirmed } from "./confirmations";
import { policyQuestion } from "./policy-text";
import type { AgentRequest } from "./request";
import { runTool, type Report } from "./run-tool";
import { NOBODY, readById } from "./show-record";
import { toolInput } from "./tool-input";

const searchInput = z.object({
  question: z.string().min(1).max(MAX_QUESTION_LENGTH).describe("The manager's question in full, without names or pay."),
  country: z
    .enum(["IN", "US"])
    .optional()
    .describe("Only if the manager named a country. Leave it out if they didn't. For a person whose record you read, their own country is used."),
});

const proposeInput = z.object({
  employeeId: z.string(),
  policy: z.string().min(1).max(200).describe("The policy's ID from search_policy, or words from its title."),
  sections: z
    .array(z.string())
    .max(100)
    .optional()
    .describe("The letters of the sections, such as B. Leave it out for the whole policy, or to see which sections there are."),
});

/** The tools for company policies. They only read: text gets into a letter through create_offer_letter. */
export function createPolicyTools(request: AgentRequest, report: Report) {
  return {
    search_policy: tool({
      description:
        "Search the company's written policies for a question. Returns the sections that address it, or says that no policy covers it.",
      inputSchema: toolInput(searchInput),
      execute: (input) => runTool(report, "Searching the policies", () => search(request, input)),
    }),
    propose_policy_text: tool({
      description:
        "Read the exact sections of a policy's original document, to propose adding them to a person's letter. It adds nothing: name the sections to the manager and ask them first.",
      inputSchema: toolInput(proposeInput),
      execute: (input) => runTool(report, "Reading the policy", () => propose(request, input)),
    }),
  };
}

async function search(request: AgentRequest, { question, country: asked }: z.infer<typeof searchInput>) {
  const country = request.person?.country ?? asked;
  const result = country ? await searchPolicies({ question, country }) : await searchAllCountries(question);
  if (!result.ok) return { problem: `The search didn't work, so you don't know whether a policy covers this. ${result.reason}` };

  const { sections } = result;
  if (!country && sections.some((section) => section.country !== "BOTH")) {
    return { askCountry: "The policies differ by country. Ask the manager which country they mean, and answer nothing yet." };
  }
  return {
    searchedFor: country ? countryNames[country] : "Policies that cover both countries",
    ...(sections.length === 0 && { nothingFound: "No policy covers this. Say so, and add nothing from general knowledge." }),
    sections: sections.map(({ documentId, title, versionNo, sectionTitle, content, country: covers }) => ({
      ...{ policyId: documentId, policy: title, version: versionNo, section: sectionTitle, text: content },
      covers: documentCountryNames[covers],
    })),
  };
}

async function propose(request: AgentRequest, { employeeId, policy: wanted, sections }: z.infer<typeof proposeInput>) {
  const person = await readById(employeeId);
  if (!person) return { problem: NOBODY };
  const matches = await findByIdOrTitle(wanted);
  if (matches.length !== 1) return describeMatches(matches);

  const opened = await openPolicy(matches[0], person.country);
  if (!opened.ok) return { refused: [opened.reason] };
  const chosen = chooseSections(opened, sections?.map(fromLetter));
  if (!chosen.ok) {
    return { refused: chosen.reasons, sections: opened.outline.sections.map(({ number, shortTitle }) => ({ letter: toLetter(number), title: shortTitle })) };
  }
  request.policies.set(opened.policy.id, opened);
  // The agent asks about these sections now, so each question counts as open.
  for (const { number } of chosen.sections) isConfirmed(policyQuestion(person, opened, number), request.id, false);
  return {
    ...{ policyId: opened.policy.id, policy: opened.policy.title, version: opened.policy.versionNo },
    ...(await describeAdded(person, opened)),
    sections: chosen.sections.map(({ number, shortTitle, blocks }) => ({
      ...{ letter: toLetter(number), title: shortTitle },
      text: blocks.flatMap(({ lines }) => lines).filter((line) => line.trim()).join("\n"),
    })),
    next: "Unless the manager already agreed to exactly these sections, name the policy, its version and the title of each section, and ask them to go ahead. The letters are only for you, so never show them. After their answer, use read_template, propose_policy_text and create_offer_letter, all in that same turn.",
  };
}

/** What is in the letter now, because new sections replace the old ones of the same policy. */
async function describeAdded(person: EmployeeRecord, { policy }: OpenPolicy) {
  const latest = await findLatestLetter(person.id);
  const added = latest?.terms.policies?.find(({ title }) => title.toLowerCase() === policy.title.toLowerCase());
  if (!added) return {};
  return {
    alreadyInLetter: `Version ${added.versionNo}, sections ${added.sections.map(({ number }) => toLetter(number)).join(", ")}. To add more, give these letters again together with the new ones.`,
  };
}

async function findByIdOrTitle(wanted: string): Promise<Policy[]> {
  if (z.uuid().safeParse(wanted).success) {
    const policy = await findPolicy(wanted);
    return policy ? [policy] : [];
  }
  const words = toWords(wanted);
  const matches = (await listPolicies()).filter(({ title }) => words.every((word) => toWords(title).includes(word)));
  const inUse = matches.filter(({ isActive }) => isActive);
  const exact = inUse.filter(({ title }) => title.toLowerCase() === wanted.trim().toLowerCase());
  if (exact.length === 1) return exact;
  return inUse.length > 0 ? inUse : matches.slice(0, 1);
}

function toWords(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter((word) => !["the", "policy", "and", "of"].includes(word)) ?? [];
}

async function describeMatches(matches: Policy[]) {
  const policies = matches.length > 0 ? matches : (await listPolicies()).filter(({ isActive }) => isActive);
  return {
    problem: matches.length > 0 ? "Several policies match. Choose by ID, or ask the manager which one." : "No policy has this title. These are the ones in use. If one is clearly meant, call this again with its ID.",
    policies: policies.map(({ id, title, country, versionNo }) => ({
      ...{ policyId: id, title, version: versionNo },
      covers: documentCountryNames[country],
    })),
  };
}
