import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { resources, saved_resources } from '@/lib/db/schema'
import { desc, eq } from 'drizzle-orm'
import { getResources } from '@/lib/utils/resources'
import { signedInUserId } from '@/lib/auth/session-user'

/**
 * Everything on the signed-in teacher's shelf, newest first.
 *
 * The join is the interesting part. saved_resources holds uuids from the
 * resources table, but every card on the site links to /resources/<sheet id>,
 * and that detail page resolves against the Google Sheet rather than the uuid
 * table -- a uuid in that URL is a 404, which I checked against production
 * before writing this. So the uuid is turned back into a YouTube id, and the
 * YouTube id is matched against the live sheet to recover the id the rest of
 * the site uses. Returning the uuid would have produced a shelf of dead links
 * that looked perfectly fine until someone clicked one.
 *
 * getResources() is cached in memory, so the sheet lookup costs nothing after
 * the first call in a worker.
 */
export const dynamic = 'force-dynamic'

/**
 * One teacher's shelf and no one else's, so it must never be held in a shared
 * cache. OpenNext does not cache this route today, but the same is true of
 * /api/materials, which sets the header anyway -- a Cloudflare rule written
 * later cannot know which of our routes are per-user, so each one says so.
 */
const PRIVATE = { 'cache-control': 'private, no-store' }

export async function GET(request: NextRequest) {
  try {
    const auth = await signedInUserId(request)
    if (!auth.ok) return auth.response

    const rows = await db
      .select({
        youtube_id: resources.youtube_id,
        title: resources.title,
        purpose: resources.purpose,
        format: resources.format,
        grade_band: resources.grade_band,
        skill: resources.skill,
        is_free: resources.is_free,
        saved_at: saved_resources.saved_at,
      })
      .from(saved_resources)
      .innerJoin(resources, eq(resources.id, saved_resources.resource_id))
      .where(eq(saved_resources.user_id, auth.userId))
      .orderBy(desc(saved_resources.saved_at))

    if (!rows.length) {
      return NextResponse.json({ items: [], total: 0 }, { headers: PRIVATE })
    }

    const sheet = await getResources()
    const byYoutubeId = new Map(
      sheet.filter(r => r.youtube_id).map(r => [r.youtube_id as string, r])
    )

    const items = rows.map(row => {
      const live = row.youtube_id ? byYoutubeId.get(row.youtube_id) : undefined

      // Still in the library: hand back exactly what the library's own cards
      // get, so a shelf card and a browse card are the same component with the
      // same link.
      if (live) {
        return {
          ...live,
          saved_at: row.saved_at,
          in_library: true,
        }
      }

      // Saved once, since withdrawn from the sheet. It is still this teacher's
      // choice, so it is still listed -- but with in_library false, because
      // there is no detail page left to send them to. Quietly dropping it
      // would look like the shelf had lost something.
      return {
        id: null,
        title: row.title,
        purpose: row.purpose ?? '',
        category: null,
        format: row.format ?? 'Link',
        grade_band: row.grade_band ?? '3-8',
        skill: row.skill ?? 'General',
        is_free: row.is_free ?? false,
        published_at: null,
        thumbnail_url: row.youtube_id
          ? `https://i.ytimg.com/vi/${row.youtube_id}/mqdefault.jpg`
          : undefined,
        youtube_id: row.youtube_id ?? undefined,
        saved_at: row.saved_at,
        in_library: false,
      }
    })

    return NextResponse.json({ items, total: items.length }, { headers: PRIVATE })
  } catch (error) {
    console.error('Error reading the shelf:', error)
    return NextResponse.json(
      { error: 'Failed to load your shelf', items: [], total: 0 },
      { status: 500, headers: PRIVATE },
    )
  }
}
