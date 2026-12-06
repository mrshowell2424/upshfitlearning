import { redirect } from "next/navigation";

/**
 * /shelf was live for about half an hour on 2026-12-06 before the page moved
 * to /planner, which had been a static stub promising the same thing. Anyone
 * who opened it in that window, or a link posted from it, still lands here.
 *
 * 307 rather than 308 on purpose: a permanent redirect is cached by browsers
 * more or less forever, and nothing here needs that. /planner is excluded from
 * the sitemap and disallowed in robots.txt, so there is no ranking to preserve.
 */
export default function ShelfRedirect(): never {
  redirect("/planner");
}
