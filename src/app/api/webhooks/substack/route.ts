import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { verifyWebhookSignature } from "@/lib/utils/webhook-signature";

/**
 * New Substack articles, turned into rows in `articles`.
 *
 * SETTING IT UP. Substack has no native webhook, so the sender is whatever was
 * wired up outside this repo: Zapier, Make, or a script. It has to sign the
 * exact request body with HMAC-SHA256 using SUBSTACK_WEBHOOK_SECRET and send
 * the hex digest as `x-substack-signature: sha256=<hex>`. Bare hex works too.
 * With the variable unset the endpoint rejects everything, which is deliberate:
 * an open writer into the articles table is worse than a dead integration.
 *
 * WHAT WAS WRONG. This route used to read the signature header, check only
 * that it was non-empty, and leave the verification itself commented out. Any
 * request carrying any value at all for that header could insert articles. The
 * trap was that it looked secured -- there was a secret, a header and a 401 --
 * and the check would have started mattering at exactly the moment someone set
 * SUBSTACK_WEBHOOK_SECRET and believed they had turned security on.
 *
 * Verification is in @/lib/utils/webhook-signature and is async because Node's
 * synchronous crypto throws on Workers; see the note in the Stripe webhook for
 * what that cost there.
 */

/**
 * The day out of whatever Substack sent, or null.
 *
 * published_at is a date column: drizzle reads and writes it as a
 * YYYY-MM-DD string, so a Date is not a value it takes. Anything that is
 * not a date is stored as nothing rather than as "Invalid Date".
 */
const dayOf = (v: unknown): string | null => {
  const day = String(v ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
};

export async function POST(request: NextRequest) {
  try {
    // Verify webhook secret
    const signature = request.headers.get("x-substack-signature");
    const webhookSecret = process.env.SUBSTACK_WEBHOOK_SECRET;

    if (!webhookSecret || !signature) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.text();
    if (!(await verifyWebhookSignature(body, signature, webhookSecret))) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    // A body that will not parse is the sender's bug and will not parse on the
    // retry either. 400 says so and ends it; a 500 here invites a retry storm.
    let event: {
      type?: string;
      data?: {
        title?: string;
        slug?: string;
        publication_date?: unknown;
        cover_image?: string | null;
      };
    };
    try {
      event = JSON.parse(body);
    } catch {
      return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
    }

    // Handle new publication event
    if (event.type === "publication.created") {
      const { title, slug, publication_date, cover_image } = event.data ?? {};

      // title and slug are NOT NULL. Without them the insert throws, the catch
      // below turns it into a 500, and the sender retries a payload that can
      // never land. Say 400 once instead.
      if (!title || !slug) {
        return NextResponse.json({ error: "Missing title or slug" }, { status: 400 });
      }

      await db
        .insert(articles)
        .values({
          title,
          slug,
          category: "Article",
          // A date column, which drizzle reads and writes as YYYY-MM-DD.
          // Substack sends an ISO timestamp, so take the day off the front
          // rather than handing over a Date the column cannot take.
          published_at: dayOf(publication_date),
          cover_image: cover_image || null,
          is_featured: false,
        })
        .onConflictDoNothing();

      console.log(`📝 Synced article: ${title}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
