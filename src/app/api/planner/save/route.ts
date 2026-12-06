import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { resources, saved_resources } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { signedInUserId } from '@/lib/auth/session-user'

/**
 * Add a resource to the signed-in teacher's shelf, or take it off again.
 *
 * The resource is identified by its YouTube id rather than a row id, because
 * the public resource list is keyed by Google Sheet row position while
 * saved_resources.resource_id is a uuid from the resources table. youtube_id
 * is the only key the two sides share. See /api/planner/saved for the other
 * half of that bridge.
 *
 * About 94% of the public library can be saved. The rest either carry no
 * YouTube id at all or carry one the resources table has never seen, and those
 * get a 404 saying so. The button does not offer to save them, so this is the
 * backstop rather than the thing a teacher meets.
 */

/** The row id in `resources` for a YouTube id, or null. */
async function resourceIdFor(youtubeId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: resources.id })
    .from(resources)
    .where(eq(resources.youtube_id, youtubeId))
    .limit(1)
  return row?.id ?? null
}

/** The youtube_id out of a request body, or null when it is unusable. */
async function youtubeIdFrom(request: NextRequest): Promise<string | null> {
  try {
    const body = await request.json()
    const id = typeof body?.youtube_id === 'string' ? body.youtube_id.trim() : ''
    return id || null
  } catch {
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await signedInUserId(request)
    if (!auth.ok) return auth.response

    const youtubeId = await youtubeIdFrom(request)
    if (!youtubeId) {
      return NextResponse.json({ error: 'youtube_id is required' }, { status: 400 })
    }

    const resourceId = await resourceIdFor(youtubeId)
    if (!resourceId) {
      return NextResponse.json(
        { error: 'This one cannot be saved yet', code: 'not_in_library' },
        { status: 404 }
      )
    }

    // Saving twice is a no-op rather than an error
    const [existing] = await db
      .select({ id: saved_resources.id })
      .from(saved_resources)
      .where(
        and(
          eq(saved_resources.user_id, auth.userId),
          eq(saved_resources.resource_id, resourceId)
        )
      )
      .limit(1)

    if (existing) {
      return NextResponse.json({ saved: true, alreadySaved: true })
    }

    await db.insert(saved_resources).values({
      user_id: auth.userId,
      resource_id: resourceId,
    })

    return NextResponse.json({ saved: true, alreadySaved: false })
  } catch (error) {
    console.error('Error saving resource to the shelf:', error)
    return NextResponse.json({ error: 'Failed to save resource' }, { status: 500 })
  }
}

/**
 * Take a resource off the shelf.
 *
 * Removing something that is not there succeeds. The caller wanted it gone and
 * it is gone; a 404 would only make the button flicker back to "saved" on a
 * double click.
 */
export async function DELETE(request: NextRequest) {
  try {
    const auth = await signedInUserId(request)
    if (!auth.ok) return auth.response

    const youtubeId = await youtubeIdFrom(request)
    if (!youtubeId) {
      return NextResponse.json({ error: 'youtube_id is required' }, { status: 400 })
    }

    const resourceId = await resourceIdFor(youtubeId)
    if (!resourceId) {
      // Nothing with this id was ever saveable, so there is nothing to remove.
      return NextResponse.json({ saved: false, removed: false })
    }

    await db
      .delete(saved_resources)
      .where(
        and(
          eq(saved_resources.user_id, auth.userId),
          eq(saved_resources.resource_id, resourceId)
        )
      )

    return NextResponse.json({ saved: false, removed: true })
  } catch (error) {
    console.error('Error removing resource from the shelf:', error)
    return NextResponse.json({ error: 'Failed to remove resource' }, { status: 500 })
  }
}
