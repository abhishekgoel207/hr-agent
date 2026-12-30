import { jsonSchema } from "ai";
import { z } from "zod";

/**
 * Describes a tool's input to the LLM in the simplest form, because models drop
 * details when every field may also be empty. Some send empty values anyway, so
 * those are taken out before the input is checked.
 */
export function toolInput<Schema extends z.ZodObject>(schema: Schema) {
  const described = z.toJSONSchema(schema, { io: "input" });
  return jsonSchema<z.infer<Schema>>(described as Parameters<typeof jsonSchema>[0], {
    validate: (value) => {
      const result = schema.safeParse(withoutEmpty(value));
      return result.success
        ? { success: true, value: result.data }
        : { success: false, error: result.error };
    },
  });
}

function withoutEmpty(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, part]) => part !== null && !(typeof part === "string" && !part.trim()))
      .map(([name, part]) => [name, tidyList(part)]),
  );
}

/** Models sometimes send a list as text, or fill its entries with nulls. */
function tidyList(part: unknown): unknown {
  const list = typeof part === "string" && /^\s*\[\s*[{\]\d"]/.test(part) ? tryToParse(part) : part;
  if (!Array.isArray(list)) return part;
  return list.map((entry: unknown) =>
    typeof entry === "object" && entry !== null
      ? Object.fromEntries(Object.entries(entry).filter(([, value]) => value !== null))
      : entry,
  );
}

function tryToParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
