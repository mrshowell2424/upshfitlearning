'use client'

import { useState, useEffect } from 'react'
import Header from '@/components/shared/Header'
import Footer from '@/components/shared/Footer'
import { ChevronField, ColorBar } from '@/components/shared/BrandMarks'

/**
 * A tone per category, fixed by position in CATEGORIES.
 *
 * Same five-and-amber set the resource library uses, and keyed the same way:
 * by position in a list written out in this file, never by position in what
 * the API happened to return. A count-sorted order would reshuffle every dot
 * on the day one category overtook another.
 */
const TONES = [
  { dot: '#EC9388', wash: 'bg-wash-coral', ink: 'text-coral-ink' },
  { dot: '#DE8FAD', wash: 'bg-wash-pink', ink: 'text-pink-ink' },
  { dot: '#B19FDB', wash: 'bg-wash-lavender', ink: 'text-lavender-ink' },
  { dot: '#89BECF', wash: 'bg-wash-teal', ink: 'text-teal-ink' },
  { dot: '#FFB13F', wash: 'bg-wash-amber', ink: 'text-amber-ink' },
] as const

interface Article {
  id: string
  slug: string
  title: string
  /** The article's own Substack URL. */
  url: string
  description: string
  tag: string
  image?: string
}

export default function TeachersLounge() {
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState('all')

  useEffect(() => {
    const fetchArticles = async () => {
      try {
        const response = await fetch('/api/lounge/articles')
        const data = await response.json()
        setArticles(data.articles || [])
      } catch (error) {
        console.error('Failed to fetch articles:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchArticles()
  }, [])

  const categories = ['All', 'Classroom moves', 'Teacher brain', 'AI in class', 'Learning Science', 'Coaching']
  /** The tone for a category, by its place in the list above. */
  const toneFor = (category: string) => {
    const i = categories.filter(c => c !== 'All').findIndex(
      c => c.toLowerCase() === category.toLowerCase()
    )
    return TONES[(i < 0 ? 0 : i) % TONES.length]
  }

  const displayArticles = articles
  const featuredArticle = displayArticles[0]

  /**
   * The featured post is the newest one, and it used to appear twice: once in
   * the panel above and again as the first card, because the grid was the
   * whole list. It is dropped from the grid while it has a panel of its own.
   *
   * The panel only shows on "all". Filtered to a category, the newest post
   * overall is usually not in that category, so a panel above a grid it has
   * nothing to do with reads as a bug rather than a feature.
   */
  const showFeatured = selectedCategory === 'all' && !!featuredArticle

  const filteredArticles = selectedCategory === 'all'
    ? displayArticles.filter(a => !showFeatured || a.id !== featuredArticle.id)
    : displayArticles.filter(a => a.tag.toLowerCase() === selectedCategory.toLowerCase())

  return (
    <div className="flex flex-col min-h-screen">
      <Header />

      <main id="main" tabIndex={-1} className="flex-1">
        {/*
          Hero. The same wash gradient, chevrons, eyebrow and colour bar the
          library, courses and behavior pages carry -- this was the last page
          still opening on bare white, which made it read as a different site
          reached through the same header.
        */}
        <section className="relative overflow-hidden py-12 md:py-16 px-5 md:px-8 bg-[linear-gradient(135deg,#FCF1F0_0%,#FBF0F4_30%,#F5F2FA_64%,#F0F6F9_100%)]">
          <ChevronField className="hidden lg:block absolute -right-14 -top-10 w-[400px] h-[400px]" opacity={0.3} />

          <div className="relative max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row items-start sm:justify-between gap-5">
              <div>
                <div className="inline-flex items-center rounded-full bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-wide text-coral-ink">
                  From the newsletter
                </div>
                <ColorBar className="mt-3 mb-5" />

                <h1 className="text-[30px] md:text-[48px] font-bold text-charcoal mb-2">
                  The Teacher&apos;s Lounge
                </h1>
                <p className="max-w-2xl text-base md:text-lg text-text-body">
                  Short reads for the ten minutes you actually get. Straight from the newsletter, no lesson prep required.
                </p>
              </div>

              {/* Level with the eyebrow. A vertical offset put it in the
                  middle of the chevron field, floating over the artwork. */}
              <a
                href="https://mrshowell24.substack.com/subscribe"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center min-h-[44px] px-5 bg-coral-ink text-white rounded-xl font-semibold hover:bg-coral-ink-press transition-colors whitespace-nowrap shrink-0"
              >
                Subscribe free →
              </a>
            </div>
          </div>
        </section>

        {/* The newest post, given room. */}
        {!loading && showFeatured && (
          <section className="px-5 md:px-8 py-12 bg-white">
            <div className="max-w-7xl mx-auto">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 rounded-3xl bg-wash-lavender p-5 md:p-8">
                <div className="lg:col-span-2">
                  <a href={featuredArticle.url} target="_blank" rel="noopener noreferrer" className="block">
                    <div className="bg-white rounded-2xl aspect-video overflow-hidden border border-white">
                      {featuredArticle.image ? (
                        <img src={featuredArticle.image} alt={featuredArticle.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-[linear-gradient(135deg,#FCF1F0_0%,#FBF0F4_30%,#F5F2FA_64%,#F0F6F9_100%)]" />
                      )}
                    </div>
                  </a>
                </div>
                <div className="lg:col-span-1 flex flex-col justify-center">
                  {/* It was the biggest thing on the page with nothing saying
                      why, and its tag was the one card detail it dropped. */}
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-lavender-ink">
                      Newest post
                    </span>
                    {featuredArticle.tag && (
                      <span className={`inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${toneFor(featuredArticle.tag).ink}`}>
                        {featuredArticle.tag}
                      </span>
                    )}
                  </div>

                  <h2 className="text-[28px] font-bold text-charcoal mb-3 leading-tight">
                    {featuredArticle.title}
                  </h2>
                  <p className="text-text-body mb-5">
                    {featuredArticle.description}
                  </p>
                  <a
                    href={featuredArticle.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 min-h-[44px] text-lavender-ink font-semibold underline underline-offset-4 decoration-1 hover:decoration-2"
                  >
                    Read it on Substack →
                  </a>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Filters + article grid */}
        <section className="bg-white border-t border-hairline">
          <div className="flex flex-col lg:flex-row">
            {/* Sidebar filters, matching the resource library */}
            <aside className="lg:w-80 lg:flex-shrink-0 px-5 md:px-8 py-8 border-b lg:border-b-0 lg:border-r border-border bg-white">
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-charcoal mb-3">
                Category
              </h3>
              <div className="space-y-1">
                <label className="flex items-center gap-2 cursor-pointer min-h-[36px] rounded-md px-1 -mx-1 hover:bg-gray-050">
                  <input
                    type="checkbox"
                    checked={selectedCategory === 'all'}
                    onChange={() => setSelectedCategory('all')}
                    className="w-4 h-4 cursor-pointer"
                  />
                  <span className="text-sm text-charcoal">All posts</span>
                  <span className="text-xs text-text-muted ml-auto">{displayArticles.length}</span>
                </label>

                {categories
                  .filter((c) => c !== 'All')
                  .map((category) => {
                    const key = category.toLowerCase()
                    const count = displayArticles.filter(
                      (a) => a.tag.toLowerCase() === key
                    ).length
                    if (count === 0) return null
                    return (
                      <label
                        key={category}
                        className="flex items-center gap-2 cursor-pointer min-h-[36px] rounded-md px-1 -mx-1 hover:bg-gray-050"
                      >
                        <input
                          type="checkbox"
                          checked={selectedCategory === key}
                          onChange={() =>
                            setSelectedCategory(selectedCategory === key ? 'all' : key)
                          }
                          className="w-4 h-4 cursor-pointer"
                        />
                        {/* The colour this category carries on its cards,
                            the same cue the library and courses sidebars give. */}
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                          style={{ backgroundColor: toneFor(category).dot }}
                        />
                        <span className="text-sm text-charcoal">{category}</span>
                        <span className="text-xs text-text-muted ml-auto">{count}</span>
                      </label>
                    )
                  })}
              </div>
            </aside>

            {/* Articles */}
            <div className="flex-1 min-w-0 px-5 md:px-8 py-8">
              {/* Counts the lounge, not the grid. The featured post is pulled
                  out of the grid above, so counting rows would quietly report
                  one fewer post than the page actually holds. */}
              <p className="text-sm text-text-muted mb-6">
                {selectedCategory === 'all' ? (
                  <>
                    {displayArticles.length} post{displayArticles.length !== 1 ? 's' : ''} in the lounge
                  </>
                ) : (
                  <>
                    {filteredArticles.length} post{filteredArticles.length !== 1 ? 's' : ''} in this category
                  </>
                )}
              </p>

              {loading ? (
                <div className="rounded-3xl bg-wash-lavender text-center py-12">
                  <p className="text-lavender-ink font-semibold">Loading articles…</p>
                </div>
              ) : filteredArticles.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredArticles.map((article) => {
                    const tone = toneFor(article.tag)
                    return (
                    <article
                      key={article.id}
                      className="border border-hairline rounded-3xl overflow-hidden hover:-translate-y-1 transition-transform flex flex-col bg-white"
                    >
                      {/* The tile behind a drawing takes its category's wash,
                          so a post that has no image still lands somewhere
                          rather than on grey. */}
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`block ${tone.wash} aspect-video overflow-hidden border-b border-hairline`}
                      >
                        {article.image ? (
                          <img src={article.image} alt={article.title} className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <div className="w-full h-full" />
                        )}
                      </a>
                      <div className="p-5 flex flex-col flex-1">
                        {/* Grey here was the only thing on the card that did
                            not say which category it belonged to. */}
                        <p className={`text-[10px] font-bold uppercase tracking-[0.12em] mb-2 ${tone.ink}`}>
                          {article.tag}
                        </p>
                        <h3 className="text-[16px] font-bold text-charcoal mb-2 leading-tight">
                          {article.title}
                        </h3>
                        <p className="text-sm text-text-body mb-3 flex-1">
                          {article.description}
                        </p>
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-sm ${tone.ink} underline underline-offset-4 decoration-1 hover:decoration-2`}
                        >
                          Read it →
                        </a>
                      </div>
                    </article>
                    )
                  })}
                </div>
              ) : (
                <div className="rounded-3xl bg-wash-coral text-center py-12">
                  <p className="text-coral-ink font-semibold">No articles in this category.</p>
                </div>
              )}
            </div>
          </div>
        </section>

      </main>

      <Footer />
    </div>
  )
}
