import Papa from 'papaparse'

const GOOGLE_SHEETS_ID = '1dVlowQJxditueoFpI42NOnZrlJ1sArKPRqfPQwFAqrc'

// Column positions in the published sheet. The header labels are misleading:
// column 4 is labeled "Description" but holds the YouTube URL, and column 5
// labeled "URL" holds the resource link (Slides, Docs, etc).
const COL = {
  date: 1,
  title: 2,
  purpose: 3,
  youtubeUrl: 4,
  resourceUrl: 5,
  summary: 6,
  access: 7,
  // 14, not 13. Column 13 is headed "Content" and holds a topic -- Universal,
  // ELA, Blended Learning -- while column 14 is "Created By" and holds the
  // credit: @mrshowell24 on 634 rows, "Gold Community" on 15. Reading 13 made
  // isOwnVideo() wrong in both directions, because credit was blank on nearly
  // every row (so somebody else's video counted as ours, Gold Community
  // included) and non-blank with a topic on the two dozen that have one (so
  // her own videos were thrown out).
  createdBy: 14,
  // Column M. Where the credit goes when an activity came from somebody
  // else's idea: a name, an X handle, or a link to a podcast or a post.
  // 519 of 2860 rows carry one.
  inspiredBy: 12,
} as const

/**
 * Publishers whose material is not ours to list.
 *
 * These are matched against the access column, lowercased, because that is
 * where the name actually turns up: a row that should read free or paid reads
 * "Edutopia" instead. A row like that is a pointer to somebody else's resource
 * rather than one of ours, so it never enters the store.
 */
const EXCLUDED_SOURCES = ['edutopia'] as const

/**
 * Contributors whose rows are not ours to publish.
 *
 * Unlike EXCLUDED_SOURCES, which only ever turns up in the access column,
 * a person's name can land anywhere on the row -- the "Created By" credit,
 * the title, the access column, or a link to their own site -- so most of
 * the row is checked. SKIPPED_BY_CONTRIBUTOR_CHECK says what is not.
 */
const EXCLUDED_CONTRIBUTORS = ['monica'] as const

/**
 * The two cells the check does not read, for opposite reasons.
 *
 * The summary is the original social caption, so it is prose. The sessions
 * tab already carries a Friends-themed caption about Monica's recipes, which
 * credits nobody; matching prose would drop a resource over a joke.
 *
 * "Inspired By" is the opposite problem. It is where an outside educator is
 * credited for an idea on a row that is otherwise ours, and 519 rows carry
 * such a credit -- every one of them published. Reading it here would mean a
 * row of Stephanie's own work, merely inspired by an excluded contributor,
 * got dropped for naming them. The row is excluded on who made it, not on
 * who it was inspired by, so the exclusion marker goes in the access column
 * where "Edutopia" already goes.
 */
const SKIPPED_BY_CONTRIBUTOR_CHECK: readonly number[] = [
  COL.summary,
  COL.inspiredBy,
]

/**
 * Not preceded by a letter, so "@monica", "Monica Reyes" and "monica_t" all
 * match while "harmonica" does not. Built once rather than per row.
 */
const EXCLUDED_CONTRIBUTOR_PATTERNS = EXCLUDED_CONTRIBUTORS.map(
  (name) => new RegExp(`(?<![a-z])${name}`, 'i')
)

/**
 * Credits that mean the activity is not ours to put on the site.
 *
 * This is the other half of the rule, and it reads the one column
 * SKIPPED_BY_CONTRIBUTOR_CHECK leaves out. A name in "Inspired By" is
 * normally a credit to print -- see parseInspiredBy -- but some sources are
 * ones whose material should not be reposted at all, even reworked. Those go
 * here, and the row never reaches the site.
 *
 * Written as patterns rather than plain strings because the same source is
 * spelled more than one way. "@ebacademics" and "EB academics" are the same
 * name with and without the handle, so one pattern covers both.
 */
const EXCLUDED_INSPIRATIONS: readonly RegExp[] = [
  // "@ebacademics" (19 rows) and "EB academics" (1).
  /(?<![a-z])@?eb\s?academics\b/i,
  // "EB Teacher", "Eb Teacher", "Eb teacher" (14 rows).
  /(?<![a-z])eb\s+teacher/i,
  // Their podcast (6 rows).
  /teaching\s+middle\s+school\s+ela/i,
  // "EB" and "Eb" on their own (3 rows). Anchored, unlike the rest: a bare
  // two-letter pattern loose in a cell would match any future credit with a
  // standalone "Eb" in it, which is far too much reach for the three rows
  // it is here to catch.
  /^eb$/i,
]

/**
 * True when the "Inspired By" cell credits a source whose material is not
 * ours to repost.
 */
export function namesExcludedInspiration(inspiredBy?: string): boolean {
  const value = inspiredBy?.trim()
  if (!value) return false
  return EXCLUDED_INSPIRATIONS.some((pattern) => pattern.test(value))
}

/**
 * True when a cell on the row names an excluded contributor, skipping the
 * cells listed above.
 */
export function namesExcludedContributor(
  cells: readonly (string | undefined)[],
  skip: readonly number[] = SKIPPED_BY_CONTRIBUTOR_CHECK
): boolean {
  return cells.some((cell, i) => {
    if (!cell || skip.includes(i)) return false
    return EXCLUDED_CONTRIBUTOR_PATTERNS.some((pattern) => pattern.test(cell))
  })
}

/**
 * Upshift's own YouTube handle, including the misspellings that appear in the
 * sheet's "Created By" column (@mrshowel24, @rshowell24, @mrhsowell24).
 */
const OWN_CHANNEL_PATTERN = /mr\s*h?showell|mrshowell|mrhsowell|mrshowel|rshowell/i

/**
 * A line that is nothing but a "watch this" call to action — "Watch:",
 * "Watch the demo!", "Watch it here:". These pointed at the share link that
 * gets stripped below, so on the site they'd dangle with nothing after them.
 * Anchored and length-capped so genuine prose survives ("Watch kids race to
 * guess", "watch the chaos calm down").
 */
const WATCH_CTA_LINE = /^watch\b[^.?]{0,70}[:!]?$/i

/**
 * Summaries in the sheet are the original social captions, so they carry emoji,
 * hashtags, a "Watch:" prompt and a trailing share link (buff.ly or the YouTube
 * URL). Strip all of it so the description reads as site copy, and tidy the
 * whitespace left behind.
 */
export function cleanSummary(raw?: string): string | undefined {
  if (!raw) return undefined

  const withoutNoise = raw
    // share/tracking links and the YouTube URL
    .replace(/https?:\/\/\S+/g, '')
    // emoji, pictographs, dingbats and their variation selectors
    .replace(
      /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu,
      ''
    )
    // hashtags — letter-led so "#1" and similar survive
    .replace(/#[A-Za-z]\w*/g, '')

  const cleaned = withoutNoise
    .split('\n')
    .map(line => line.replace(/[ \t]{2,}/g, ' ').trim())
    // drop the orphaned watch prompts, keeping real sentences
    .filter(line => !WATCH_CTA_LINE.test(line))
    .join('\n')
    // no more than one blank line between paragraphs
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return cleaned || undefined
}

/**
 * The five browsing categories. The sheet's Purpose column has grown to 37
 * distinct values, which is far too many to filter by, so each one folds into
 * exactly one of these.
 */
export const RESOURCE_CATEGORIES = [
  'Instructional Strategies',
  'Classroom Management',
  'Leadership & Coaching',
  'Technology & Blended Learning',
  'Assessment & Feedback',
] as const

export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number]

/**
 * Categories travel through URLs as slugs, never as their display names.
 *
 * Three of the five contain an ampersand, and the deployed Worker decodes the
 * query string twice: a properly encoded %26 arrives as a literal &, which
 * splits the parameter in half. "Leadership & Coaching" became
 * "category=Leadership " plus a junk parameter, so those three categories
 * returned nothing while the two without ampersands worked. It was reported
 * by a tester, not caught here, because it only happens once deployed.
 *
 * A slug removes the hazard rather than escaping around it, and gives a
 * shareable URL as a side effect.
 */
export function categorySlug(category: string): string {
  return category
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Resolve a slug back to its category. Display names still work, so any link
 *  shared before this change keeps working. */
export function categoryFromSlug(value?: string | null): ResourceCategory | null {
  if (!value) return null
  const exact = RESOURCE_CATEGORIES.find(c => c === value)
  if (exact) return exact
  const slug = categorySlug(value)
  return RESOURCE_CATEGORIES.find(c => categorySlug(c) === slug) ?? null
}

/**
 * Where a category sits in RESOURCE_CATEGORIES, for anything that colours by
 * it.
 *
 * The order in that list is the one thing both ends can agree on. The filter
 * sidebar renders whatever order the API hands back, which is by count, so
 * keying a colour off the rendered position would reshuffle every dot and
 * every card the day one category overtakes another. Accepts a display name
 * or a slug, since callers have one or the other.
 */
export function categoryIndex(value?: string | null): number {
  const category = categoryFromSlug(value ?? null)
  return category ? RESOURCE_CATEGORIES.indexOf(category) : 0
}

/**
 * Every Purpose in the sheet, mapped to its category. Keys are lower-cased
 * because the sheet's capitalisation is inconsistent ("Science Instructional
 * strategies"). Anything unrecognized falls back to Instructional Strategies,
 * so a newly-typed Purpose still shows up rather than vanishing.
 */
const PURPOSE_TO_CATEGORY: Record<string, ResourceCategory> = {
  // Instructional Strategies — subject strategies, curricula and thinking routines
  'instructional strategies': 'Instructional Strategies',
  'ela instructional strategies': 'Instructional Strategies',
  'math instructional strategies': 'Instructional Strategies',
  'science instructional strategies': 'Instructional Strategies',
  'social studies instructional strategies': 'Instructional Strategies',
  'basic reading instructional strategies': 'Instructional Strategies',
  ckla: 'Instructional Strategies',
  'project zero': 'Instructional Strategies',
  eduprotocols: 'Instructional Strategies',
  'd school': 'Instructional Strategies',
  vocabulary: 'Instructional Strategies',
  discussion: 'Instructional Strategies',
  retrieval: 'Instructional Strategies',
  'group work': 'Instructional Strategies',
  'depth and complexity': 'Instructional Strategies',
  cte: 'Instructional Strategies',

  // Classroom Management — routines, culture, the calendar and families
  'classroom management': 'Classroom Management',
  organization: 'Classroom Management',
  'bell work': 'Classroom Management',
  mtss: 'Classroom Management',
  sel: 'Classroom Management',
  'back to school': 'Classroom Management',
  'end of the year': 'Classroom Management',
  holiday: 'Classroom Management',
  parent: 'Classroom Management',

  // Leadership & Coaching — adult learning and PD
  coaching: 'Leadership & Coaching',
  session: 'Leadership & Coaching',
  'make and take': 'Leadership & Coaching',
  data: 'Leadership & Coaching',
  indiana: 'Leadership & Coaching',

  // Technology & Blended Learning
  'blended learning': 'Technology & Blended Learning',
  'game based learning': 'Technology & Blended Learning',
  'technology instructional strategies': 'Technology & Blended Learning',

  // Assessment & Feedback
  reflection: 'Assessment & Feedback',
  feedback: 'Assessment & Feedback',
  'formative assessment': 'Assessment & Feedback',
  goal: 'Assessment & Feedback',
}

export function categoryForPurpose(purpose?: string): ResourceCategory {
  const key = purpose?.trim().toLowerCase()
  if (!key) return 'Instructional Strategies'
  return PURPOSE_TO_CATEGORY[key] ?? 'Instructional Strategies'
}

export interface Resource {
  id: string
  title: string
  /** The raw Purpose from the sheet, kept for search and the detail page. */
  purpose: string
  /** One of the five browsing categories, derived from purpose. */
  category: ResourceCategory
  format: string
  grade_band: string
  skill: string
  is_free: boolean
  published_at: string | Date
  thumbnail_url?: string
  youtube_id?: string
  youtube_url?: string
  resource_url?: string
  summary?: string
  created_by?: string
  inspired_by?: string
}

/**
 * One piece of a credit line. `href` is set when the piece is a link.
 */
export interface CreditSegment {
  text: string
  href?: string
}

/**
 * Values that mean "no credit recorded" rather than naming anyone.
 */
const NO_CREDIT = /^(unknown|n\/a|#n\/a|-+|\?+|none|tbd)$/i

/**
 * Google Calendar rewrites a link it is given into a google.com/url?q=
 * redirect. One row carries one, without even a scheme, so it would render as
 * a wall of tracking parameters. Unwrap it to the page it points at.
 */
function unwrapRedirect(url: string): string {
  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`)
    if (parsed.hostname.endsWith('google.com') && parsed.pathname === '/url') {
      const target = parsed.searchParams.get('q')
      if (target?.startsWith('http')) return target
    }
    return parsed.toString()
  } catch {
    return url
  }
}

/**
 * What to show instead of a 120-character URL. The host is short, honest and
 * tells a teacher where the link goes.
 */
function linkLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

// A URL, or a bare google.com/url redirect, or an @handle. Split on these so
// the text around them survives: several rows read "Design @historysandoval"
// or "Choice 1- @nadinegilkison", and the label is part of the credit.
// The handle must not follow a word character or a dot, so "name@example.com"
// stays an email rather than becoming a link to x.com/example.
const CREDIT_TOKEN =
  /(https?:\/\/\S+|(?:www\.)?google\.com\/url\?\S+|(?<![\w.])@[A-Za-z0-9_]+)/g

/**
 * Turn one "Inspired By" cell into the lines of a credit, each line a list of
 * segments to render. Returns undefined when the cell names nobody, so the
 * caller can leave the credit off entirely rather than print an empty label.
 *
 * Handles are linked to X because that is what an @handle means here -- 115
 * of the 264 distinct values are nothing but a handle. A handle that is wrong
 * in the sheet was already wrong on the page; linking it does not invent the
 * error, but it does make it louder, so a credit that matters should be
 * checked in the sheet rather than here.
 */
export function parseInspiredBy(raw?: string): CreditSegment[][] | undefined {
  const value = raw?.trim()
  if (!value || NO_CREDIT.test(value)) return undefined

  const lines: CreditSegment[][] = []

  for (const line of value.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || NO_CREDIT.test(trimmed)) continue

    const segments: CreditSegment[] = []
    let cursor = 0

    for (const match of trimmed.matchAll(CREDIT_TOKEN)) {
      const token = match[0]
      const start = match.index ?? 0

      const before = trimmed.slice(cursor, start)
      if (before.trim()) segments.push({ text: before.trim() })

      if (token.startsWith('@')) {
        segments.push({ text: token, href: `https://x.com/${token.slice(1)}` })
      } else {
        // Trailing punctuation belongs to the sentence, not the URL.
        const url = token.replace(/[.,;:)\]]+$/, '')
        const href = unwrapRedirect(url)
        segments.push({ text: linkLabel(href), href })
      }

      cursor = start + token.length
    }

    const rest = trimmed.slice(cursor)
    if (rest.trim()) segments.push({ text: rest.trim() })

    if (segments.length) lines.push(segments)
  }

  return lines.length ? lines : undefined
}

/**
 * True when the resource is one of Upshift's own videos: it has a YouTube video
 * and its "Created By" credit is either Upshift's handle or blank. Rows credited
 * solely to someone else (a guest, or the Gold Community) are excluded.
 */
export function isOwnVideo(resource: Resource): boolean {
  if (!resource.youtube_id) return false

  const credit = resource.created_by?.trim()
  if (!credit) return true // unattributed rows in her own sheet are hers

  return OWN_CHANNEL_PATTERN.test(credit)
}

async function fetchGoogleSheetResources(): Promise<Resource[]> {
  try {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEETS_ID}/export?format=csv`

    const response = await fetch(csvUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; UpshiftLearningBot/1.0)',
      },
    })

    if (!response.ok) {
      console.error('Google Sheets CSV export error:', response.status, response.statusText)
      return []
    }

    const csv = await response.text()

    // Purpose, Summary and Description cells contain commas, quotes and hard
    // line breaks, so the CSV must be parsed properly — splitting on '\n'
    // shreds every multi-line row and misaligns the columns after it.
    const { data: rows, errors } = Papa.parse<string[]>(csv, { skipEmptyLines: true })

    if (errors.length) {
      console.warn(`Google Sheet CSV parsed with ${errors.length} warning(s); first:`, errors[0]?.message)
    }

    if (rows.length < 2) {
      console.warn('Google Sheet is empty or inaccessible')
      return []
    }

    const resources: Resource[] = []
    const excludedByContributor: string[] = []
    const excludedByInspiration: string[] = []

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i]

      const title = row[COL.title]?.trim()
      if (!title) continue

      const youtubeUrl = row[COL.youtubeUrl]?.trim()
      const youtubeId = extractYoutubeId(youtubeUrl)
      const access = row[COL.access]?.trim().toLowerCase() ?? ''

      // Rows whose access column names a publisher instead of free or paid are
      // somebody else's material that landed in the sheet. Two rows currently
      // say "Edutopia" where the access value belongs, and those should not be
      // listed as Upshift resources. Dropping them here keeps them out of the
      // library, the search and the standard matcher at once, rather than in
      // each place that renders a resource.
      if (EXCLUDED_SOURCES.some((name) => access.includes(name))) continue

      // Rows naming an excluded contributor are somebody else's material and
      // must not be posted to the hub. Dropped here, at the one place the
      // sheet becomes site data, so the library, the search and the standard
      // matcher all honour it without each knowing about it.
      if (namesExcludedContributor(row)) {
        excludedByContributor.push(title)
        continue
      }

      // And rows crediting a source whose material is not ours to repost,
      // even reworked. Counted separately from the rule above because the
      // reason is different: who it came from, not who made it.
      if (namesExcludedInspiration(row[COL.inspiredBy])) {
        excludedByInspiration.push(title)
        continue
      }

      resources.push({
        id: String(i),
        title,
        purpose: row[COL.purpose]?.trim() || '',
        category: categoryForPurpose(row[COL.purpose]),
        format: 'Video',
        grade_band: 'K-12',
        skill: 'Teaching Strategies',
        is_free: !access.includes('paid') && access !== 'false',
        published_at: row[COL.date]?.trim() || new Date().toISOString(),
        thumbnail_url: youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg` : undefined,
        youtube_id: youtubeId,
        youtube_url: youtubeId ? `https://www.youtube.com/watch?v=${youtubeId}` : undefined,
        resource_url: row[COL.resourceUrl]?.trim() || undefined,
        summary: cleanSummary(row[COL.summary]),
        created_by: row[COL.createdBy]?.trim() || undefined,
        inspired_by: row[COL.inspiredBy]?.trim() || undefined,
      })
    }

    console.log(`✓ Loaded ${resources.length} resources from Google Sheets`)
    if (excludedByContributor.length) {
      // Named, not counted. The rule reads every cell including "Inspired By",
      // which credits outside educators on 519 rows that are otherwise ours,
      // so a row dropped by mistake has to be legible in the log.
      console.log(
        `  held back ${excludedByContributor.length} row(s) naming an excluded contributor: ${excludedByContributor.join(', ')}`
      )
    }
    if (excludedByInspiration.length) {
      console.log(
        `  held back ${excludedByInspiration.length} row(s) credited to an excluded inspiration`
      )
    }
    return resources
  } catch (error) {
    console.error('Error fetching Google Sheets:', error)
    return []
  }
}

function extractYoutubeId(url?: string): string | undefined {
  if (!url) return undefined
  try {
    // Handle youtube.com/watch?v=ID
    if (url.includes('youtube.com/watch')) {
      const match = url.match(/[?&]v=([^&]+)/)
      return match ? match[1] : undefined
    }
    // Handle youtu.be/ID
    if (url.includes('youtu.be/')) {
      const match = url.match(/youtu\.be\/([^?&]+)/)
      return match ? match[1] : undefined
    }
  } catch (e) {
    console.error('Error extracting YouTube ID:', e)
  }
  return undefined
}

let cachedResources: Resource[] | null = null
let cacheTime = 0
const CACHE_DURATION = 5 * 60 * 1000

/**
 * Her own videos that best fit a standard, scored against the standard's skills
 * and match_keys. Used by the "Resources to remix" tab, which previously showed
 * two hardcoded placeholders.
 */
export async function getResourcesForStandard(
  terms: string[],
  limit = 6
): Promise<Resource[]> {
  const all = (await getResources()).filter(isOwnVideo)
  const needles = terms
    .map(term => term.trim().toLowerCase())
    .filter(term => term.length > 2)

  if (!needles.length) return all.slice(0, limit)

  const scored = all.map(resource => {
    const haystack = [resource.title, resource.purpose, resource.summary]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    let score = 0
    for (const needle of needles) {
      if (haystack.includes(needle)) score += 10
      // also credit individual words, so "Textual Evidence" reaches "evidence"
      for (const word of needle.split(/\s+/)) {
        if (word.length > 3 && haystack.includes(word)) score += 2
      }
    }
    return { resource, score }
  })

  const hits = scored
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(entry => entry.resource)

  // Never leave the tab empty — top up with recent own videos
  if (hits.length < limit) {
    for (const resource of all) {
      if (hits.length >= limit) break
      if (!hits.includes(resource)) hits.push(resource)
    }
  }

  return hits
}

export async function getResourceById(id: string): Promise<Resource | null> {
  const all = await getResources()
  return all.find(r => r.id === id) ?? null
}

/**
 * Other resources worth pairing with this one: Upshift's own videos, preferring
 * the same purpose, never the resource itself.
 */
export async function getRelatedOwnVideos(resource: Resource, limit = 3): Promise<Resource[]> {
  const all = await getResources()
  const candidates = all.filter(r => r.id !== resource.id && isOwnVideo(r))

  const samePurpose = resource.purpose
    ? candidates.filter(r => r.purpose === resource.purpose)
    : []

  // Top up with any other own video so the rail is never half-empty
  const rest = candidates.filter(r => !samePurpose.includes(r))
  return [...samePurpose, ...rest].slice(0, limit)
}

export async function getResources(): Promise<Resource[]> {
  const now = Date.now()

  if (cachedResources && (now - cacheTime) < CACHE_DURATION) {
    return cachedResources
  }

  const resources = await fetchGoogleSheetResources()
  cachedResources = resources
  cacheTime = now

  return resources
}
