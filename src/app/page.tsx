'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/providers/AuthProvider'
import Header from '@/components/shared/Header'
import Footer from '@/components/shared/Footer'
import { ChevronField, ColorBar, Highlight, Staircase } from '@/components/shared/BrandMarks'
import { isStandardCode, standardHref } from '@/lib/utils/standards'
import { RESOURCE_TOTAL, STANDARD_TOTAL } from '@/lib/constants/totals'
import { PRINCIPLES } from '@/lib/constants/learning-science'
import { IMPACT, ORG, SERVICES, serviceTone } from '@/lib/constants/org'
import HUB from '@/../scripts/reading-hub-counts.json'

/**
 * The four brand tones, in logo order, as the class names this page needs.
 *
 * Everything on this page that repeats -- chips, stat tiles, cards -- steps
 * through this array by index rather than naming a colour, which is what keeps
 * coral, rose, lavender, teal running in the logo's order no matter how many
 * items a list grows to. Adding a seventh hub set cannot produce two lavender
 * cards side by side, because the seventh is index 6 and lands back on coral.
 *
 * The ink shades are the only colours allowed on text here: the soft brand
 * colours themselves run about 2:1 on white and fail outright, so they stay on
 * blocks, bars and dots where nothing has to be read off them.
 */
const TONES = [
  { wash: 'bg-wash-coral', tint: '#F8D9D5', ink: 'text-coral-ink', soft: '#EC9388' },
  { wash: 'bg-wash-pink', tint: '#F3D8E2', ink: 'text-pink-ink', soft: '#DE8FAD' },
  { wash: 'bg-wash-lavender', tint: '#E4DDF2', ink: 'text-lavender-ink', soft: '#B19FDB' },
  { wash: 'bg-wash-teal', tint: '#D6E8EE', ink: 'text-teal-ink', soft: '#89BECF' },
] as const

/**
 * What a teacher can open today, with the counts read off the content.
 *
 * This section exists because the site had grown a long way past what the
 * home page admitted to. A visitor landing here saw a standard matcher and
 * three cards, and had no way of knowing there were 468 mysteries, 650
 * articles and a lesson builder behind them.
 *
 * The numbers come from scripts/reading-hub-counts.json, which is counted
 * from the content by a builder and checked, because a page that advertises
 * a number is a page that will eventually advertise a wrong one.
 */
const HUB_SETS = [
  {
    href: '/science-of-reading',
    eyebrow: 'Science of Reading',
    title: 'The lesson builder',
    body: `Pick a skill and get the whole lesson: thirteen steps, a workbook, spelling tests, word games and a decodable \u2014 across ${HUB.sequence} lessons in one teaching sequence.`,
  },
  {
    href: '/science-of-reading/resources',
    eyebrow: 'Reading mysteries',
    title: `${HUB.mysteries} cases, two versions each`,
    body: `A week\u2019s mystery for every grade from K to 12. Solve it, where the text rules the others out \u2014 or debate it, where three suspects are arguable and the evidence is what counts.`,
  },
  {
    href: '/science-of-reading/resources',
    eyebrow: 'Informational articles',
    title: `${HUB.articles} articles on science and social studies`,
    body: `Every one written at two Lexile levels with five questions and answers \u2014 ${HUB.articleVersions.toLocaleString()} versions in all \u2014 so the group reading below grade reads the same text as everybody else.`,
  },
  {
    href: '/passages',
    eyebrow: 'Decodable passages',
    title: `${HUB.passages} passages at ${HUB.passageLevels} reading levels`,
    body: `A passage for every one of the ${HUB.concepts} phonics concepts, written at ${HUB.passageLevels} levels so the group reading below grade still reads the pattern.`,
  },
  {
    href: '/word-ladders',
    eyebrow: 'Word work',
    title: `${HUB.ladders} word ladders, ${HUB.spelling} spelling banks`,
    body: `Ladders, dictation banks, ${HUB.heartWords} heart words and ${HUB.morphemes} morpheme families \u2014 the daily work, already written.`,
  },
  {
    href: '/science-of-reading/threads',
    eyebrow: 'Knowledge threads',
    title: `${HUB.threads} threads that build knowledge`,
    body: `Articles sequenced so each one stands on what the last one taught, because comprehension is knowledge as much as it is strategy.`,
  },
]

/** The three doors, with the tone each one carries through its card. */
const START_HERE = [
  {
    href: '/match',
    eyebrow: 'Find standards',
    title: 'Standard matcher',
    body: 'Search by code or describe what you\u2019re teaching, and we\u2019ll find the exact standard.',
    cta: 'Get started',
  },
  {
    href: '/resources',
    eyebrow: 'Discover resources',
    title: 'Resource library',
    body: `All ${RESOURCE_TOTAL.toLocaleString()} curated resources, free with an account. Filter by grade, skill, and format.`,
    cta: 'Browse resources',
  },
  {
    href: '/lounge',
    eyebrow: 'Learn more',
    title: 'Teacher\u2019s lounge',
    body: 'Read articles, watch videos, and learn from teaching strategies grounded in learning science.',
    cta: 'Read articles',
  },
]

export default function Home() {
  const [searchInput, setSearchInput] = useState('')
  const router = useRouter()
  const { isPremium } = useAuth()

  const handleSearch = (query: string) => {
    const trimmed = query.trim()
    if (!trimmed) return

    // A standard code goes straight to that standard's detail page, so the
    // deconstruction, blueprint, resources and generator are all right there.
    if (isStandardCode(trimmed)) {
      router.push(standardHref(trimmed))
      return
    }

    // Plain-language search: premium users get the resource library, everyone
    // else gets the standard matcher.
    if (isPremium) {
      router.push(`/resources?search=${encodeURIComponent(trimmed)}`)
    } else {
      router.push(`/match?q=${encodeURIComponent(trimmed)}`)
    }
  }

  const examples = [
    { code: 'RL.2.1', subject: 'ELA' },
    { code: 'RI.4.2', subject: 'ELA' },
    { code: 'L.5.4', subject: 'ELA' },
    { code: 'RL.6.3', subject: 'ELA' },
    { code: '2.NBT.B.5', subject: 'Math' },
    { code: '3.MD.A.1', subject: 'Math' },
    { code: '5.LS1.A', subject: 'Science' },
    { code: 'K.PS2.A', subject: 'Science' },
    { code: '3.5.C', subject: 'Social Studies' },
    { code: '4.4.B', subject: 'Social Studies' },
  ]

  const stats = [
    { href: '/resources', figure: RESOURCE_TOTAL.toLocaleString(), label: 'Resources' },
    { href: '/match', figure: String(STANDARD_TOTAL), label: 'Standards' },
    { href: '/match/random', figure: 'K\u201312', label: 'Grade span' },
    { href: '/learning-science', figure: String(PRINCIPLES.length), label: 'Learning science principles' },
  ]

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main id="main" tabIndex={-1} className="flex-1">
        {/*
          Hero.

          The background runs the four washes in logo order instead of the grey
          ramp it used to carry, and the chevrons bleed off the right-hand edge
          behind it. Both are decoration and both stay out of the reading
          column: the field is hidden below lg, where the column fills the
          screen and the mark would sit under the headline.
        */}
        <section className="relative overflow-hidden py-12 md:py-24 px-5 md:px-8 bg-[linear-gradient(135deg,#FCF1F0_0%,#FBF0F4_30%,#F5F2FA_64%,#F0F6F9_100%)]">
          <ChevronField className="hidden lg:block absolute -right-16 -top-10 w-[460px] h-[460px]" />

          <div className="relative max-w-7xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/75 rounded-full">
              <span className="text-xs font-bold tracking-wide text-coral-ink uppercase">
                Upshift Learning · Your shift starts here
              </span>
            </div>
            <ColorBar className="mt-3 mb-6" />

            <h1 className="text-[32px] sm:text-4xl md:text-5xl font-bold text-charcoal mb-4 leading-[1.15] md:leading-tight max-w-4xl">
              Describe what you&apos;re teaching.<br className="hidden sm:inline" />{" "}
              We&apos;ll hand you <Highlight>the lesson.</Highlight>
            </h1>

            <p className="text-base md:text-lg text-text-body mb-8 max-w-2xl">
              Search by standard or describe what you&apos;re teaching. Get a lesson blueprint, resources, and materials.
            </p>

            {/* Search */}
            <div className="mb-6 max-w-2xl">
              <div
                className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white rounded-3xl p-3 border border-white"
                style={{ boxShadow: '0 16px 40px rgba(17,17,17,.10)' }}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0 pl-1">
                  <span className="text-xl flex-shrink-0" style={{ color: '#FF6A5B' }} aria-hidden="true">✳</span>
                  <input
                    type="text"
                    placeholder='RL.2.1 — or "text evidence"'
                    className="flex-1 min-w-0 outline-none text-base sm:text-sm placeholder:text-text-muted py-2 sm:py-0"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch(searchInput)}
                  />
                </div>
                <button
                  onClick={() => handleSearch(searchInput)}
                  className="bg-coral-ink hover:bg-coral-ink-press text-white px-6 min-h-[44px] rounded-2xl text-sm font-semibold transition-colors flex-shrink-0"
                >
                  Match my standard
                </button>
              </div>
            </div>

            {/* Example chips, stepping through the four tones in logo order. */}
            <div className="flex items-center gap-2 md:gap-3 mb-12 flex-wrap">
              <span className="text-sm text-text-muted">Try:</span>
              {examples.slice(0, 7).map((example, i) => {
                const tone = TONES[i % TONES.length]
                return (
                  <Link
                    key={example.code}
                    href={standardHref(example.code)}
                    className={`inline-flex items-center min-h-[44px] px-4 ${tone.wash} ${tone.ink} rounded-full text-sm font-semibold border border-white hover:-translate-y-0.5 transition-transform`}
                    title={`${example.subject} — open ${example.code}`}
                  >
                    {example.code}
                  </Link>
                )
              })}
            </div>

            {/* Stat tiles. Each carries its tone as a bar above the figure, so
                the colour is doing the counting-off and the number stays ink. */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {stats.map((stat, i) => {
                const tone = TONES[i % TONES.length]
                return (
                  <Link
                    key={stat.label}
                    href={stat.href}
                    className="bg-white rounded-3xl p-5 md:p-6 text-center border border-white hover:-translate-y-0.5 transition-transform"
                    style={{ boxShadow: '0 8px 22px rgba(17,17,17,.06)' }}
                  >
                    <span
                      aria-hidden="true"
                      className="block mx-auto mb-3 h-1.5 w-10 rounded-full"
                      style={{ backgroundColor: tone.soft }}
                    />
                    <div className={`text-3xl md:text-4xl font-bold mb-1 ${tone.ink}`}>{stat.figure}</div>
                    <div className="text-xs uppercase font-bold tracking-wider text-text-faint">{stat.label}</div>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* Start here. Three wash cards on white, one tone each. */}
        <section className="py-14 md:py-24 px-5 md:px-8 bg-white">
          <div className="max-w-7xl mx-auto">
            <p className="text-xs font-bold tracking-wider text-coral-ink uppercase mb-3">Three ways in</p>
            <h2 className="text-3xl md:text-4xl font-bold text-charcoal mb-8">Start here</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {START_HERE.map((card, i) => {
                const tone = TONES[i % TONES.length]
                return (
                  <Link
                    key={card.title}
                    href={card.href}
                    className={`group block ${tone.wash} rounded-3xl p-6 border border-white hover:-translate-y-1 transition-transform`}
                  >
                    <span
                      aria-hidden="true"
                      className="mb-4 flex h-10 w-10 items-center justify-center rounded-2xl text-base font-bold"
                      style={{ backgroundColor: tone.tint, color: 'var(--color-charcoal)' }}
                    >
                      {i + 1}
                    </span>
                    <div className={`text-xs font-bold tracking-wider uppercase mb-2 ${tone.ink}`}>
                      {card.eyebrow}
                    </div>
                    <h3 className="text-xl font-bold text-charcoal mb-3">{card.title}</h3>
                    <p className="text-sm text-text-body mb-4">{card.body}</p>
                    <span className={`inline-flex items-center gap-2 font-semibold ${tone.ink}`}>
                      {card.cta}
                      <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* Everything in the hub, with the counts read off the content.
            White cards on a wash, the reverse of the section above it, so two
            card grids in a row do not read as one long shelf. */}
        <section className="py-14 md:py-24 px-5 md:px-8 bg-wash-lavender">
          <div className="max-w-7xl mx-auto">
            <p className="text-xs font-bold tracking-wider text-teal-ink uppercase mb-3">What&rsquo;s inside</p>
            <h2 className="text-3xl md:text-4xl font-bold text-charcoal mb-3">
              Built here, not bought in.
            </h2>
            <p className="text-base md:text-lg text-text-body mb-10 max-w-2xl">
              Every passage, case and word list on this site was written for it. Nothing is
              off-the-shelf, and all of it is yours to print.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {HUB_SETS.map((s, i) => {
                const tone = TONES[i % TONES.length]
                return (
                  <Link
                    key={s.title}
                    href={s.href}
                    className="block bg-white rounded-3xl p-6 border border-white hover:-translate-y-1 transition-transform"
                    style={{ boxShadow: '0 8px 22px rgba(17,17,17,.05)' }}
                  >
                    <span
                      aria-hidden="true"
                      className="mb-4 block h-1.5 w-12 rounded-full"
                      style={{ backgroundColor: tone.soft }}
                    />
                    <div className={`text-xs font-bold tracking-wider uppercase mb-2 ${tone.ink}`}>
                      {s.eyebrow}
                    </div>
                    <h3 className="text-lg font-bold text-charcoal mb-2 leading-snug">{s.title}</h3>
                    <p className="text-sm text-text-body leading-relaxed">{s.body}</p>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* Who makes it. Carried over from upshiftlearning.org, which used to
            be a second site saying this while this one held the work. */}
        <section className="relative overflow-hidden py-14 md:py-24 px-5 md:px-8 bg-white">
          <div className="relative max-w-7xl mx-auto">
            <p className="text-xs font-bold tracking-wider text-coral-ink uppercase mb-3">
              Who makes this
            </p>
            <h2 className="text-3xl md:text-4xl font-bold text-charcoal mb-3 max-w-3xl leading-tight">
              Better learning starts with <Highlight colour="#EC9388">stronger educators.</Highlight>
            </h2>
            <p className="text-base md:text-lg text-text-body mb-10 max-w-2xl leading-relaxed">
              {ORG.name} works alongside teachers, school leaders, and workforce teams to transform
              how people learn, grow, and lead. The hub above is free. The work below is how we
              build with schools and teams directly.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-10">
              {IMPACT.map((item, i) => {
                const tone = TONES[i % TONES.length]
                return (
                  <div key={item.figure} className={`${tone.wash} rounded-3xl p-6 text-center border border-white`}>
                    <div className={`text-3xl md:text-4xl font-bold mb-2 ${tone.ink}`}>{item.figure}</div>
                    <div className="text-sm text-text-body leading-snug">{item.label}</div>
                  </div>
                )
              })}
            </div>

            <div className="flex flex-wrap gap-2 mb-8">
              {SERVICES.map((s, i) => (
                <Link
                  key={s.name}
                  href="/services"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 bg-white border border-hairline rounded-full text-sm font-semibold text-charcoal hover:border-charcoal transition-colors"
                >
                  {/* The same colour this service's card carries on
                      /services, so the pill and the card are one thing. */}
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: serviceTone(i).dot }}
                  />
                  {s.name}
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <Link
                href="/services"
                className="inline-flex items-center justify-center min-h-[48px] px-7 rounded-2xl bg-coral-ink hover:bg-coral-ink-press text-white font-semibold transition-colors"
              >
                Explore What We Offer
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center min-h-[48px] px-7 rounded-2xl bg-white border-2 border-charcoal text-charcoal font-semibold hover:bg-gray-050 transition-colors"
              >
                Ready to Shift?
              </Link>

              {/* The kit's growth mark, parked at the end of the row it belongs
                  to rather than floated, so it cannot land on the copy at a
                  width nobody tested. */}
              <Staircase className="ml-auto hidden sm:flex" />
            </div>

            <p className="mt-8 text-sm text-text-muted max-w-2xl">
              {ORG.name} is a registered 501(c)(3) nonprofit organization incorporated in the State
              of Ohio. EIN {ORG.ein} · Ohio Charter Number {ORG.charter}.
            </p>
          </div>
        </section>

      </main>
      <Footer />
    </div>
  )
}
