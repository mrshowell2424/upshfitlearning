'use client'

import { useState } from 'react'
import { useAuth } from '@/providers/AuthProvider'
import { Staircase } from '@/components/shared/BrandMarks'
import { CATEGORIES, COURSES, type CourseCategory } from './courses-data'

const BUTTON =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 min-h-[44px] font-semibold transition-colors text-center'

/**
 * A tone per category, fixed by position in CATEGORIES.
 *
 * Keyed by index rather than by name so the colour follows the category
 * everywhere it appears -- the dot in the sidebar, the chip on the card and
 * the bar across its top are the same colour for the same track, which is the
 * only thing making the filter and the grid feel like one control. Five
 * categories against four tones means Quick PD comes back round to coral;
 * that is the logo order repeating, not a collision to fix.
 */
const TONES = [
  { wash: 'bg-wash-coral', ink: 'text-coral-ink', soft: '#EC9388' },
  { wash: 'bg-wash-pink', ink: 'text-pink-ink', soft: '#DE8FAD' },
  { wash: 'bg-wash-lavender', ink: 'text-lavender-ink', soft: '#B19FDB' },
  { wash: 'bg-wash-teal', ink: 'text-teal-ink', soft: '#89BECF' },
] as const

const toneFor = (category: CourseCategory) =>
  TONES[Math.max(0, CATEGORIES.indexOf(category)) % TONES.length]

/**
 * The Google Classroom link is All-Access only, so it's rendered for members and
 * replaced with a plans prompt for everyone else.
 */
function ClassroomAccess({ url, ink }: { url: string; ink: string }) {
  const { isPremium, isLoading } = useAuth()

  if (isLoading) {
    return <div className="h-11 rounded-lg bg-white/70 animate-pulse" aria-hidden="true" />
  }

  /**
   * Signed out, this link is the same on all thirteen cards: the same words
   * to the same page. Drawn as a full-width outlined button it became the
   * heaviest thing in the grid, repeated thirteen times, which buried the
   * titles -- the one thing that differs between the cards. That is the
   * mistake HowItWorks was pulled out of the cards to fix, committed again
   * one element lower down.
   *
   * So it stays, because it is how a teacher signs up, but quietly: a text
   * link in the card's own ink. min-h-[44px] keeps the touch target even
   * though the text no longer fills a box.
   */
  if (!isPremium) {
    return (
      <a
        href="/auth/signup"
        className={`inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold ${ink} underline underline-offset-4 decoration-1 hover:decoration-2`}
      >
        Create a free account to join
        <span aria-hidden="true">→</span>
      </a>
    )
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`${BUTTON} bg-coral-ink text-white hover:bg-coral-ink-press`}
    >
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 3L2 8l10 5 10-5-10-5zM2 13.5V17c0 .6 4.5 3 10 3s10-2.4 10-3v-3.5l-10 5-10-5z" />
      </svg>
      Join in Google Classroom
    </a>
  )
}

/**
 * Said once, above the grid.
 *
 * This used to sit inside every card — two panels of heading, paragraph and
 * button, repeated for all thirteen courses. The terms are identical for every
 * course, so repeating them buried the one thing that differs: which course it
 * actually is.
 */
function HowItWorks() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
      <div className="rounded-3xl border border-white bg-wash-coral p-5">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-coral-ink mb-1.5">
          With All-Access
        </h3>
        <p className="text-sm text-text-body">
          Every course is included at no extra cost, delivered through Google
          Classroom. Join any of them whenever you like.
        </p>
      </div>

      <div className="rounded-3xl border border-white bg-wash-teal p-5">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-teal-ink mb-1.5">
          For graduate credit
        </h3>
        <p className="text-sm text-text-body">
          Courses marked{' '}
          <span className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-teal-ink align-middle">
            Grad credit
          </span>{' '}
          carry credit through Malone University — open to anyone, no membership
          needed. Email{' '}
          {/* The site's link blue is 4.47:1 on this panel's teal wash, which
              is under AA for 14px text. The panel's own ink is 7.35:1 on it,
              and the underline is permanent so the link still reads as one
              without the blue doing that job. */}
          <a
            href="mailto:hello@upshiftlearning.org"
            className="text-teal-ink font-semibold underline underline-offset-2"
          >
            hello@upshiftlearning.org
          </a>{' '}
          to enroll.
        </p>
      </div>
    </div>
  )
}

export function AnnouncedCourses() {
  const [active, setActive] = useState<CourseCategory | 'All'>('All')

  // Only offer a category that actually has courses in it
  const available = CATEGORIES.filter(category =>
    COURSES.some(course => course.category === category)
  )
  const countFor = (category: CourseCategory) =>
    COURSES.filter(course => course.category === category).length

  const visible =
    active === 'All' ? COURSES : COURSES.filter(course => course.category === active)

  return (
    <section className="bg-white">
      <div className="flex flex-col lg:flex-row">
        {/* Sidebar filters, matching the resource library so the two pages
            behave the same way. */}
        <aside className="lg:w-72 lg:flex-shrink-0 px-5 md:px-8 py-8 border-b lg:border-b-0 lg:border-r border-border bg-white">
          <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-charcoal mb-3">
            Category
          </h3>
          <div className="space-y-1">
            <label className="flex items-center gap-2 cursor-pointer min-h-[36px] rounded-md px-1 -mx-1 hover:bg-gray-050">
              <input
                type="checkbox"
                checked={active === 'All'}
                onChange={() => setActive('All')}
                className="w-4 h-4 cursor-pointer"
              />
              <span className="text-sm text-charcoal">All courses</span>
              <span className="text-xs text-text-muted ml-auto">{COURSES.length}</span>
            </label>

            {available.map(category => (
              <label
                key={category}
                className="flex items-center gap-2 cursor-pointer min-h-[36px] rounded-lg px-1 -mx-1 hover:bg-gray-050"
              >
                <input
                  type="checkbox"
                  checked={active === category}
                  onChange={() => setActive(active === category ? 'All' : category)}
                  className="w-4 h-4 cursor-pointer"
                />
                {/* Same colour this category carries on its cards. */}
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                  style={{ backgroundColor: toneFor(category).soft }}
                />
                <span className="text-sm text-charcoal">{category}</span>
                <span className="text-xs text-text-muted ml-auto">{countFor(category)}</span>
              </label>
            ))}
          </div>

          {/*
            Five filters against a grid thirteen cards tall leaves most of this
            column empty on a desktop. The kit's staircase is what goes in the
            corner of an empty space, and its four colours are the four the
            dots above are drawn from, so it reads as the legend it nearly is.
            Hidden below lg, where the sidebar is a short row and there is no
            empty space to fill.
          */}
          <Staircase className="hidden lg:flex mt-10" />
        </aside>

        {/* Course grid */}
        <div className="flex-1 min-w-0 px-5 md:px-8 py-8">
          <HowItWorks />

          <p className="text-sm text-text-muted mb-6">
            {visible.length} course{visible.length !== 1 ? 's' : ''}
            {active !== 'All' ? ` in ${active}` : ''}
          </p>

          {/*
            items-start, so a card is as tall as what is in it.

            Stretched to the row, a one-line title like "Positive Perks" left
            a hole between the title and the link with nothing to put in it,
            because no course here has a blurb yet. Ragged bottoms are the
            better trade: the gap between cards reads as layout, the gap
            inside one reads as something that failed to load. When the
            blurbs land this can go back to stretching.
          */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
            {visible.map(course => {
              const tone = toneFor(course.category)
              return (
              /*
                The card carries its track's wash rather than white, so the
                grid is colour-coded at a glance and matches the dot in the
                sidebar without needing a legend. The chips then go white on
                the wash, the reverse of what they were on a white card --
                same two colours, swapped, so nothing new was introduced.

                This also fixes the hole in the middle of a short card. Every
                course here is missing its blurb, so a card is a title and a
                gap; on white that gap read as something failing to load,
                and on a wash it reads as space.
              */
              <article
                key={course.title}
                className={`flex flex-col rounded-3xl border border-white ${tone.wash} p-6 transition-transform hover:-translate-y-1`}
              >
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className={`inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${tone.ink}`}>
                    {course.category}
                  </span>
                  {course.gradCredit && (
                    <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-teal-ink">
                      Grad credit
                    </span>
                  )}
                  {course.status && (
                    <span
                      // White on brand amber is 1.80:1, the worst ratio on
                      // the site. The chip keeps the amber ink and sits on
                      // white, which every other chip on this card does too.
                      className="inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em]"
                      style={{ color: 'var(--color-amber-ink)' }}
                    >
                      {course.status}
                    </span>
                  )}
                </div>

                {/* Titles grow to their natural height; the button is pinned by
                    mt-auto so cards align without padding short titles out. */}
                <h2 className="text-[18px] font-bold text-charcoal leading-snug mb-2">
                  {course.title}
                </h2>

                {course.blurb && (
                  <p className="text-sm text-text-body leading-relaxed mb-4">{course.blurb}</p>
                )}

                <div className="pt-1">
                  <ClassroomAccess url={course.classroomUrl} ink={tone.ink} />
                </div>
              </article>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
