/**
 * HMAC-SHA256 webhook signatures, verified with Web Crypto.
 *
 * Node's crypto is synchronous and throws on Workers. That is how the Stripe
 * route came to use constructEventAsync rather than constructEvent, and the
 * note at the top of src/app/api/stripe/webhooks/route.ts records what it cost
 * to find out: every event rejected, Stripe quietly retrying, nothing visible
 * from the site. The same trap sits under any HMAC written here, so this uses
 * crypto.subtle throughout and is async for that reason alone.
 *
 * The scheme is HMAC-SHA256 of the raw request body, hex encoded, sent as
 * `sha256=<hex>`; bare hex is accepted too. Whatever sends the webhook must be
 * configured with the same secret and the same scheme. There is no negotiation
 * and no fallback, because a fallback is a way in.
 */

const encoder = new TextEncoder();

/** Hex to bytes, or null when the string is not clean hex of even length. */
const bytesOfHex = (hex: string): Uint8Array<ArrayBuffer> | null => {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  // Backed by a real ArrayBuffer on purpose: crypto.subtle wants a BufferSource,
  // and a Uint8Array over ArrayBufferLike is not one.
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};

/**
 * True only when the header carries a signature that this secret produces for
 * this exact body. Every other outcome, including a malformed header or a
 * missing secret, is false: it fails closed, never open.
 */
export async function verifyWebhookSignature(
  body: string,
  header: string | null | undefined,
  secret: string | undefined,
): Promise<boolean> {
  if (!secret || !header) return false;
  const raw = header.trim();
  const signature = bytesOfHex(raw.startsWith("sha256=") ? raw.slice(7) : raw);
  if (!signature) return false;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    // subtle.verify compares in constant time. Comparing hex strings with ===
    // does not, and leaks the signature a byte at a time to anyone patient.
    return await crypto.subtle.verify("HMAC", key, signature, encoder.encode(body));
  } catch {
    return false;
  }
}

/** The signature to send for a body, for tests and for whatever does the sending. */
export async function signWebhookBody(body: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `sha256=${hex}`;
}
