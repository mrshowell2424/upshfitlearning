import Script from "next/script";

/**
 * Cloudflare Web Analytics.
 *
 * The site had no visitor counting of any kind. `lib/utils/analytics-engine.ts`
 * looks like a tracking system and is not one: `trackEvent` logs to the console,
 * `getEvents` returns an empty array, and nothing in `src/` ever calls either.
 * So the only numbers anyone could quote were Supabase account rows, which count
 * people who signed up, not people who read a passage. Almost every page here is
 * public -- the library, the lesson sheets, the word ladders -- so signups were
 * missing the great majority of what happens on the site.
 *
 * Cloudflare's beacon is the cheap fix: free on this account, no cookies, no
 * localStorage, no identifiers that follow a reader between sites, which keeps
 * this out of consent-banner territory in a product aimed at classrooms.
 *
 * Nothing renders without a token, so a forgotten env var is a quiet no-op
 * rather than a broken <script> tag on every page.
 */
export function WebAnalytics() {
  const token = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN;

  // Dev reloads would otherwise land in the same numbers as real teachers. The
  // production build is the only place this should fire.
  if (!token || process.env.NODE_ENV !== "production") return null;

  return (
    <Script
      // `afterInteractive` is the Next default and the right one here: the
      // beacon must not compete with the page a teacher is waiting for, and it
      // does not need to run before hydration the way a consent or A/B script
      // would.
      strategy="afterInteractive"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      // `spa: true` is doing real work. This is the App Router, so moving from
      // /resources to a lesson is a pushState, not a document load. Without it
      // the beacon fires once per tab and every page a teacher visits after the
      // first one is invisible -- which would look like a site nobody reads
      // past the front door.
      data-cf-beacon={JSON.stringify({ token, spa: true })}
    />
  );
}
