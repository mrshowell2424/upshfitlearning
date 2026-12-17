import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * The Substack webhook, at the route rather than at the verifier.
 *
 * webhook-signature is covered in substack-integration.test.ts. What this
 * covers is the thing that was actually broken: the route read the signature
 * header, checked only that it was present, and left the verification
 * commented out. Any request carrying any value for x-substack-signature
 * could insert rows into articles.
 *
 * The test that matters is "a forged request changes nothing". The rest guard
 * the edges around it.
 */

const onConflictDoNothing = vi.fn().mockResolvedValue(undefined);
// The args tuple is declared rather than inferred. With no parameter the
// call signature infers as `() => ...`, every entry in mock.calls types as
// the empty tuple, and the assertion below cannot read calls[0][0] -- even
// though Drizzle passes the row at runtime. Declared through the generic
// rather than as a parameter, so there is no unused binding to lint.
const values = vi.fn<[Record<string, unknown>], { onConflictDoNothing: typeof onConflictDoNothing }>(
  () => ({ onConflictDoNothing }),
);
vi.mock("@/lib/db", () => ({
  db: { insert: () => ({ values }) },
  withDb: vi.fn(),
}));

const { POST } = await import("@/app/api/webhooks/substack/route");
const { signWebhookBody } = await import("@/lib/utils/webhook-signature");

const SECRET = "substack-test-secret";
const BODY = JSON.stringify({
  type: "publication.created",
  data: { title: "How to teach critical thinking", slug: "critical-thinking",
          publication_date: "2026-12-03T10:00:00Z", cover_image: null },
});

const post = (body: string, signature?: string) =>
  POST(new Request("http://localhost/api/webhooks/substack", {
    method: "POST",
    body,
    headers: signature ? { "x-substack-signature": signature } : {},
  }) as never);

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SUBSTACK_WEBHOOK_SECRET = SECRET;
});

describe("POST /api/webhooks/substack", () => {
  it("refuses a forged signature and writes nothing", async () => {
    const res = await post(BODY, "sha256=" + "a".repeat(64));
    expect(res.status).toBe(401);
    expect(values).not.toHaveBeenCalled();
  });

  it("refuses the request the old code accepted: any value in the header", async () => {
    const res = await post(BODY, "anything-at-all");
    expect(res.status).toBe(401);
    expect(values).not.toHaveBeenCalled();
  });

  it("refuses a body edited after it was signed", async () => {
    const signature = await signWebhookBody(BODY, SECRET);
    const tampered = BODY.replace("critical-thinking", "attacker-slug");
    const res = await post(tampered, signature);
    expect(res.status).toBe(401);
    expect(values).not.toHaveBeenCalled();
  });

  it("refuses everything when no secret is configured", async () => {
    const signature = await signWebhookBody(BODY, SECRET);
    delete process.env.SUBSTACK_WEBHOOK_SECRET;
    const res = await post(BODY, signature);
    expect(res.status).toBe(401);
    expect(values).not.toHaveBeenCalled();
  });

  it("accepts a properly signed event and stores the article", async () => {
    const res = await post(BODY, await signWebhookBody(BODY, SECRET));
    expect(res.status).toBe(200);
    expect(values).toHaveBeenCalledTimes(1);
    expect(values.mock.calls[0][0]).toMatchObject({
      title: "How to teach critical thinking",
      slug: "critical-thinking",
      published_at: "2026-12-03",
    });
  });

  it("answers a signed but unparseable body with 400, not a retryable 500", async () => {
    const junk = "{not json";
    const res = await post(junk, await signWebhookBody(junk, SECRET));
    expect(res.status).toBe(400);
    expect(values).not.toHaveBeenCalled();
  });

  it("answers a signed event with no title or slug with 400", async () => {
    const thin = JSON.stringify({ type: "publication.created", data: { slug: "x" } });
    const res = await post(thin, await signWebhookBody(thin, SECRET));
    expect(res.status).toBe(400);
    expect(values).not.toHaveBeenCalled();
  });
});
