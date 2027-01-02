/**
 * Headline numbers, in one place.
 *
 * These were previously written out in prose on the pricing page and as a
 * local constant on the matcher, which is how the pricing page came to
 * advertise "2,688+ resources" while the matcher counted 2,760. A number a
 * teacher is asked to pay against should not drift.
 *
 * Deliberately constants rather than live queries: the pricing page must
 * render even when the database is unreachable, and "0 standards" would be a
 * worse failure than a slightly stale count. Update them when the underlying
 * content changes — `bun run scripts/seed-standards-*.ts` reports the totals,
 * and /api/health shows both counts on demand.
 *
 * `bun run check:totals` compares both against the live sheet and database and
 * prints the line to change. It is in `check:db` rather than `check`, because
 * it needs the network and DATABASE_URL and `check` runs offline. Run it after
 * adding to the sheet: the constant is a published claim, and a stale one is
 * visible — the library hero counts the sheet live while the sign-in panel
 * reads this file, so the two sat on one screen disagreeing by 22.
 */

/**
 * Resources in the library, from the Google Sheet.
 *
 * Last checked against /api/health on 2027-01-02: 2809. It had read 2787,
 * which the library's own hero contradicted on screen, because the hero
 * counts what the sheet returns and this did not.
 */
export const RESOURCE_TOTAL = 2809

/** Standards carrying a full unpack and lesson blueprint. */
export const STANDARD_TOTAL = 355
