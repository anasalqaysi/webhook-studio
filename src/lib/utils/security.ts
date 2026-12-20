import crypto from "node:crypto";

/**
 * Verifies Meta's X-Hub-Signature-256 header using timing-safe comparison.
 */
export function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string | undefined
): boolean {
  if (!appSecret || !signatureHeader) {
    return false;
  }

  const [scheme, providedHex] = signatureHeader.split("=");
  if (scheme !== "sha256" || !providedHex) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  const providedBuf = Buffer.from(providedHex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Masks sensitive API tokens before returning account metadata to the UI.
 */
export function maskToken(token: string): string {
  if (!token) return "";
  if (token.length <= 10) return "••••••••";
  return `${token.slice(0, 6)}••••••••${token.slice(-4)}`;
}

/**
 * Constant-time string comparison for webhook verify tokens.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
