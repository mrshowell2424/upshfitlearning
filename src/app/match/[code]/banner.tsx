'use client'

import { useMatchTab } from './tab-context'
import { DOK_DESCRIPTIONS, type DokLevel } from '@/lib/utils/unpack'

/**
 * The banner names whatever the teacher is currently looking at. On the lesson
 * blueprint that's the lesson; on the other tabs it's the standard itself, since
 * those views are about the standard rather than one lesson built from it.
 */
/** Only the fields this banner reads; the tabs below it take the full rows. */
type BannerProps = {
  blueprint?: { title?: string | null; badge?: string | null } | null
  standard?: { code?: string | null; name?: string | null; gradeLabel?: string | null } | null
  unpack?: { dok?: DokLevel | null } | null
}

export function LessonBanner({ blueprint, standard, unpack }: BannerProps) {
  const { activeTab } = useMatchTab()
  const dok = unpack?.dok ?? undefined

  const standardLine = [standard?.code, standard?.name].filter(Boolean).join(' — ')

  const views: Record<string, { heading?: string; sub?: string; badge?: string }> = {
    blueprint: {
      heading: blueprint?.title ?? undefined,
      sub: [standard?.gradeLabel && `${standard.gradeLabel} lesson`, 'Science of Learning First']
        .filter(Boolean)
        .join(' · '),
      badge: blueprint?.badge ?? undefined,
    },
    unpack: { heading: standardLine, sub: 'Deconstructed' },
    resources: { heading: 'Resources to remix', sub: standardLine },
    generate: { heading: 'Make it for my learners', sub: standardLine },
  }

  const view = views[activeTab] ?? views.blueprint
  if (!view.heading) return null

  return (
    <div
      className="rounded-2xl overflow-hidden mb-6 px-6 md:px-8 py-6 md:py-7 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
      style={{ backgroundColor: 'var(--color-navy)' }}
    >
      <div className="min-w-0">
        <h1 className="text-[24px] md:text-[30px] font-bold uppercase text-white leading-tight">
          {view.heading}
        </h1>
        {view.sub && (
          <p
            className="text-[16px] md:text-[17px] font-semibold mt-1"
            // On the navy banner the contrast runs the other way: the ink
            // teal is 2.85:1 against it and the brand teal is 6.11:1. Dark
            // ink is for light grounds -- here the bright one is correct.
            style={{ color: 'var(--color-teal)' }}
          >
            {view.sub}
          </p>
        )}
      </div>
      {activeTab === 'unpack' && dok ? (
        <div
          className="flex-shrink-0 rounded-xl px-4 py-2"
          style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}
          title={DOK_DESCRIPTIONS[dok].blurb}
        >
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/60">
            Depth of Knowledge
          </p>
          <p className="text-[15px] font-bold text-white leading-tight">
            DOK {dok} · {DOK_DESCRIPTIONS[dok].name}
          </p>
        </div>
      ) : view.badge ? (
        <span
          className="inline-block px-5 py-2 rounded-full text-[13px] font-bold uppercase tracking-[0.08em] text-white flex-shrink-0"
          style={{ backgroundColor: 'var(--color-teal-ink)' }}
        >
          {view.badge}
        </span>
      ) : null}
    </div>
  )
}
