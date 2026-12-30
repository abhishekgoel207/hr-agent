import type { GmailMessage } from "./gmail";
import { readHeader } from "./gmail";

/** The address in a sender such as "Asha Rao <asha@example.com>". */
export function addressIn(sender: string): string {
  const [, address = sender] = /<([^<>]+)>\s*$/.exec(sender) ?? [];
  return address.trim().toLowerCase();
}

/**
 * Gmail's own result on whether the sender's address is genuine. DMARC covers
 * the address that people see. Without it, a signature or a server that belongs
 * to the same domain is needed.
 */
export function isSenderGenuine(message: GmailMessage): boolean {
  const from = readHeader(message, "From");
  const result = readHeader(message, "Authentication-Results");
  // Only the first of these headers is Gmail's. The sender could have added others below it.
  if (!from || !result || !/^\s*mx\.google\.com\s*;/i.test(result)) return false;
  // An address that hides a second one in its name isn't worth the risk.
  if ((from.match(/@/g) ?? []).length !== 1 && !/^"?[^"<>@]*"?\s*<[^<>@]+@[^<>@]+>$/.test(from.trim())) return false;

  const domain = addressIn(from).split("@")[1] ?? "";
  const dmarc = /\bdmarc=(\w+)/i.exec(result)?.[1]?.toLowerCase();
  if (dmarc) return dmarc === "pass" && new RegExp(`header\\.from=${escape(domain)}\\b`, "i").test(result);
  return result.split(";").some((part) => {
    const signed = /\bdkim=pass\b/i.test(part) && /header\.(?:i=[^\s@]*@|d=)([\w.-]+)/i.exec(part)?.[1];
    const server = /\bspf=pass\b/i.test(part) && /smtp\.mailfrom=(?:[^\s@]*@)?([\w.-]+)/i.exec(part)?.[1];
    return [signed, server].some((name) => typeof name === "string" && name.toLowerCase() === domain);
  });
}

/** Emails that no person wrote. */
export function readAutomaticKind(message: GmailMessage): "bounce" | "automatic reply" | null {
  const from = addressIn(readHeader(message, "From") ?? "");
  const type = readHeader(message, "Content-Type") ?? "";
  if (/^(mailer-daemon|postmaster)@/.test(from) || /multipart\/report/i.test(type)) return "bounce";
  const auto = readHeader(message, "Auto-Submitted");
  const isAutomatic =
    (auto !== null && !/^no\b/i.test(auto.trim())) ||
    /^(bulk|junk|list|auto_reply)$/i.test(readHeader(message, "Precedence")?.trim() ?? "") ||
    ["X-Autoreply", "X-Autorespond"].some((name) => readHeader(message, name) !== null);
  return isAutomatic ? "automatic reply" : null;
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
