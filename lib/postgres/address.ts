import { requireSetting } from "../settings";

/** The settings that hold a database address: one for records, one for what the agent knows. */
export type AddressSetting = "DATABASE_URL" | "CONTEXT_DATABASE_URL";

/** A database address, with SSL set to suit where it leads. */
export function connectionUrl(setting: AddressSetting): string {
  const url = readAddress(setting);
  const sslMode = isRenderInternal(url.hostname) ? "disable" : "verify-full";
  url.searchParams.set("sslmode", sslMode);
  return url.toString();
}

/** The name at the end of a database address. */
export function databaseName(setting: AddressSetting): string {
  return decodeURIComponent(readAddress(setting).pathname.slice(1));
}

/** The same address, leading to another database on the same server. */
export function addressForDatabase(
  setting: AddressSetting,
  name: string,
): string {
  const url = readAddress(setting);
  url.pathname = `/${name}`;
  return url.toString();
}

/** Errors here never include the address, because it contains the password. */
function readAddress(setting: AddressSetting): URL {
  const address = requireSetting(setting);
  if (!URL.canParse(address)) {
    throw new Error(`${setting} is not a valid database address.`);
  }
  return new URL(address);
}

/**
 * Render's internal addresses are short names such as "dpg-abc123-a", with no
 * dots. They only work inside Render's private network, so SSL isn't needed.
 * Every other address must use SSL with a fully checked certificate.
 */
function isRenderInternal(hostname: string): boolean {
  return /^dpg-[a-z0-9-]+$/.test(hostname);
}
