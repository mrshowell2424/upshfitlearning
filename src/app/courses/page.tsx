import Header from '@/components/shared/Header'
import Footer from '@/components/shared/Footer'
import { ChevronField, ColorBar } from '@/components/shared/BrandMarks'
import { db } from '@/lib/db'
import { courses } from '@/lib/db/schema'
import { AnnouncedCourses } from './announced'

interface Course {
  id: string
  title: string
  track: string | null
  lesson_count: number | null
  duration: string | null
  blurb: string | null
  cover_image: string | null
  is_free: boolean | null
}

/**
 * Rendered per request rather than prerendered. The course list comes from the
 * database, which is not reachable at build time, so a static page would bake
 * in an empty grid and never recover — the query throws, the catch below
 * swallows it, and the result is cached as though the table were empty.
 */
export const dynamic = 'force-dynamic'

/**
 * The page itself is public: graduate credit is open to anyone, so the courses
 * need to be visible without an account. Only the Google Classroom link is
 * member-only, gated inside AnnouncedCourses.
 */
export const metadata = {
  title: "Courses",
  description:
    "Teacher PD in five tracks - classroom management, instruction and lesson design, technology and blended learning, book studies, and quick PD.",
};

export default async function CoursesPage() {
  let courseList: Course[] = []

  try {
    courseList = (await db.select().from(courses)) as Course[]
  } catch (error) {
    console.error('Error loading courses:', error)
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main id="main" tabIndex={-1} className="flex-1">
        {/*
          Hero. The washes run in logo order rather than teal to white, and the
          chevrons sit behind the right-hand edge where the column never
          reaches, hidden below lg so they cannot land under the headline.
        */}
        <section className="relative overflow-hidden py-12 md:py-20 px-5 md:px-8 bg-[linear-gradient(135deg,#FCF1F0_0%,#FBF0F4_30%,#F5F2FA_64%,#F0F6F9_100%)]">
          <ChevronField className="hidden lg:block absolute -right-14 -top-8 w-[400px] h-[400px]" opacity={0.32} />

          <div className="relative max-w-7xl mx-auto">
            <div className="inline-flex items-center rounded-full bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-wide text-teal-ink">
              Teacher PD · Graduate credit
            </div>
            <ColorBar className="mt-3 mb-5" />

            <h1 className="text-[30px] md:text-4xl font-bold text-charcoal">Courses</h1>
            <p className="mt-3 max-w-2xl text-base md:text-lg text-text-body">
              Five tracks, built to be taken a week at a time: classroom
              management, instruction and lesson design, technology and blended
              learning, book studies, and quick PD.
            </p>
          </div>
        </section>

        <AnnouncedCourses />

        {/* Anything added to the courses table publishes here too */}
        {courseList.length > 0 && (
          <section className="pb-14 md:pb-24 px-5 md:px-8 bg-white">
            <div className="max-w-7xl mx-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courseList.map(course => (
                  <article
                    key={course.id}
                    className="border border-hairline rounded-3xl overflow-hidden hover:-translate-y-1 transition-transform flex flex-col bg-white"
                  >
                    <div className="aspect-video overflow-hidden border-b border-hairline">
                      {course.cover_image ? (
                        <img
                          src={course.cover_image}
                          alt={course.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        /* No cover art: the washes stand in, in logo order, so
                           an empty slot still looks like it belongs here. */
                        <div className="w-full h-full bg-[linear-gradient(135deg,#FCF1F0_0%,#FBF0F4_30%,#F5F2FA_64%,#F0F6F9_100%)]" />
                      )}
                    </div>

                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        {course.track && (
                          <span className="text-xs font-bold text-teal-ink uppercase tracking-[0.1em]">
                            {course.track}
                          </span>
                        )}
                        {course.duration && (
                          <>
                            <span className="text-xs text-text-muted">•</span>
                            <span className="text-xs text-text-muted">{course.duration}</span>
                          </>
                        )}
                        {course.lesson_count ? (
                          <>
                            <span className="text-xs text-text-muted">•</span>
                            <span className="text-xs text-text-muted">
                              {course.lesson_count} lessons
                            </span>
                          </>
                        ) : null}
                      </div>

                      <h3 className="text-lg font-bold text-charcoal mb-2">{course.title}</h3>

                      {course.blurb && (
                        <p className="text-sm text-text-body flex-1">{course.blurb}</p>
                      )}

                      {!course.is_free && (
                        <span className="mt-4 inline-flex w-fit items-center rounded-full bg-wash-lavender px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-lavender-ink">
                          All-Access
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
