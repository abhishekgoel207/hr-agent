/**
 * The database address from DATABASE_URL, always with SSL and a fully checked certificate.
 * This suits Render's external address. Its internal one uses a self-signed certificate,
 * which this check refuses.
 *
 * Errors here never include the address, because it contains the password.
 */
export function databaseUrl(): string {
  const address = process.env.DATABASE_URL;
  if (!address) {
    throw new Error("DATABASE_URL is missing. Add it to .env.local.");
  }
  if (!URL.canParse(address)) {
    throw new Error("DATABASE_URL is not a valid database address.");
  }

  const url = new URL(address);
  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}
