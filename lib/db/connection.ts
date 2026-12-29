/**
 * The database address from DATABASE_URL, with SSL set to suit where it leads.
 * Errors here never include the address, because it contains the password.
 */
export function databaseUrl(): string {
  const address = process.env.DATABASE_URL;
  if (!address) {
    throw new Error(
      "DATABASE_URL is missing. Add it to .env.local, or to the environment variables on Render.",
    );
  }
  if (!URL.canParse(address)) {
    throw new Error("DATABASE_URL is not a valid database address.");
  }

  const url = new URL(address);
  const sslMode = isRenderInternal(url.hostname) ? "disable" : "verify-full";
  url.searchParams.set("sslmode", sslMode);
  return url.toString();
}

/**
 * Render's internal addresses are short names such as "dpg-abc123-a", with no
 * dots. They only work inside Render's private network, so SSL isn't needed.
 * Every other address must use SSL with a fully checked certificate.
 */
function isRenderInternal(hostname: string): boolean {
  return /^dpg-[a-z0-9-]+$/.test(hostname);
}
