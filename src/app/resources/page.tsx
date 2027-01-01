'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Header from "@/components/shared/Header";
import Footer from "@/components/shared/Footer";
import ResourceCard from "@/components/shared/ResourceCard";
import { ChevronField, ColorBar } from "@/components/shared/BrandMarks";
import { RESOURCE_TOTAL } from "@/lib/constants/totals";
import { SignInGate } from "@/components/shared/SignInGate";
import { PAYMENTS_ENABLED } from "@/lib/constants/access";
import { categoryIndex, categorySlug } from "@/lib/utils/resources";

/**
 * One dot colour per category, in the order RESOURCE_CATEGORIES declares
 * them, matching the tint ResourceCard gives the same category. Five
 * categories, so amber is the fifth after the kit's four.
 */
const CATEGORY_DOTS = ['#EC9388', '#DE8FAD', '#B19FDB', '#89BECF', '#FFB13F'];

interface Resource {
  id: string;
  title: string;
  purpose: string;
  format: string;
  category?: string;
  grade_band: string;
  skill: string;
  is_free: boolean;
  published_at: string | Date;
  thumbnail_url?: string;
  youtube_id?: string;
}

function ResourcesContent() {
  const searchParams = useSearchParams();

  // The URL seeds these; after that the controls below own them, and nothing
  // writes back to the address bar. Seeding in an effect meant every visit
  // rendered the page twice -- once with the defaults, once with the real
  // values a tick later -- and fetched the default list before discarding it.
  // Reading them straight out of the params at first render costs one pass.
  const [page, setPage] = useState(() => parseInt(searchParams.get('page') || "1"));
  const [search, setSearch] = useState(() => searchParams.get('search') || "");
  const [filterType, setFilterType] = useState(() => searchParams.get('filter') || "all");
  const [category, setCategory] = useState(() => searchParams.get('category') || "all");

  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);

  // What is in the box, as against what has been searched for. Kept apart
  // because `search` triggers a fetch, and firing one per keystroke would
  // search the library thirteen times for "multiplication".
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || "");

  const [sort, setSort] = useState(() => searchParams.get('sort') || "newest");

  // Seeding at first render alone is not enough: the search box in the header
  // pushes /resources?search=... , and when you are already on this page that
  // is a soft navigation. The component stays mounted, so new params have to
  // be picked up without it. Done here during the render that brings them in,
  // rather than in an effect afterwards, so the stale list is never fetched.
  const paramsKey = searchParams.toString();
  const [lastParamsKey, setLastParamsKey] = useState(paramsKey);
  if (paramsKey !== lastParamsKey) {
    setLastParamsKey(paramsKey);
    setPage(parseInt(searchParams.get('page') || "1"));
    setSearch(searchParams.get('search') || "");
    setSearchInput(searchParams.get('search') || "");
    setFilterType(searchParams.get('filter') || "all");
    setCategory(searchParams.get('category') || "all");
    setSort(searchParams.get('sort') || "newest");
  }

  // Settle for a moment before searching, so results arrive as you stop typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch((current) => {
        if (current === searchInput) return current;
        setPage(1);
        return searchInput;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const sampleResources: Resource[] = [
    { id: "1", title: "Text Evidence Anchor Chart", purpose: "Understand how to find and cite text evidence", format: "Anchor Chart", grade_band: "K-2", skill: "Reading Comprehension", is_free: true, published_at: "2024-01-15T00:00:00.000Z" },
    { id: "2", title: "RL.2.1 Lesson Plan Bundle", purpose: "Teach students to ask and answer questions about key details", format: "Lesson Plan", grade_band: "1-3", skill: "Literature", is_free: true, published_at: "2024-01-10T00:00:00.000Z" },
    { id: "3", title: "Inferencing Strategy Guide", purpose: "Help students make inferences from text", format: "Guide", grade_band: "3-5", skill: "Reading Comprehension", is_free: true, published_at: "2024-01-05T00:00:00.000Z" },
    { id: "4", title: "Math Word Problems Grade 3", purpose: "Practice solving multi-step word problems", format: "Worksheet", grade_band: "2-4", skill: "Math", is_free: true, published_at: "2024-01-08T00:00:00.000Z" },
    { id: "5", title: "Science Observation Journal", purpose: "Record and analyze scientific observations", format: "Template", grade_band: "3-6", skill: "Science", is_free: true, published_at: "2024-01-12T00:00:00.000Z" },
    { id: "6", title: "Social Studies Timeline Activity", purpose: "Create timelines of historical events", format: "Activity", grade_band: "4-8", skill: "Social Studies", is_free: false, published_at: "2024-01-20T00:00:00.000Z" },
    { id: "7", title: "Phonics Intervention Program", purpose: "Support struggling readers with phonetic instruction", format: "Program", grade_band: "K-2", skill: "Phonics", is_free: false, published_at: "2024-01-18T00:00:00.000Z" },
    { id: "8", title: "Multiplication Fact Fluency Games", purpose: "Build speed and accuracy with multiplication facts", format: "Game", grade_band: "2-4", skill: "Math", is_free: true, published_at: "2024-01-14T00:00:00.000Z" },
    { id: "9", title: "Fraction Concepts Visual Guide", purpose: "Understand fractions through visual models", format: "Video", grade_band: "3-5", skill: "Math", is_free: true, published_at: "2024-01-11T00:00:00.000Z" },
    { id: "10", title: "Earth Systems Unit Plan", purpose: "Comprehensive unit on earth systems and weather", format: "Unit Plan", grade_band: "5-8", skill: "Science", is_free: false, published_at: "2024-01-19T00:00:00.000Z" },
    { id: "11", title: "Advanced Grammar Mastery Course", purpose: "Complete grammar instruction and practice", format: "Course", grade_band: "6-8", skill: "Grammar", is_free: false, published_at: "2024-01-21T00:00:00.000Z" },
    { id: "12", title: "Writing Workshop Bundle", purpose: "Comprehensive writing instruction and examples", format: "Bundle", grade_band: "4-6", skill: "Writing", is_free: false, published_at: "2024-01-22T00:00:00.000Z" },
    { id: "13", title: "Literacy Assessment Tools", purpose: "Complete assessment suite for literacy", format: "Assessment", grade_band: "3-5", skill: "Reading", is_free: false, published_at: "2024-01-23T00:00:00.000Z" },
  ];

  const [items, setItems] = useState<Resource[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<{ value: string; slug: string; count: number }[]>([]);
  const [accessCounts, setAccessCounts] = useState({ free: 0, paid: 0 });
  
  const pageSize = 30;

  useEffect(() => {
    const fetchResources = async () => {
      setLoading(true);
      try {
        const url = new URL('/api/resources', typeof window !== 'undefined' ? window.location.origin : 'https://hub.upshiftlearning.com');
        url.searchParams.set('page', page.toString());
        if (search) {
          url.searchParams.set('search', search);
        }
        // Filtering happens server-side against the whole sheet — filtering the
        // 30-item page client-side would only ever search the current page.
        if (category !== 'all') {
          url.searchParams.set('category', category);
        }
        if (filterType !== 'all') {
          url.searchParams.set('access', filterType);
        }
        // Ordering is the API's job too, for the same reason: it has the whole
        // library, and this page only ever holds thirty rows of it.
        url.searchParams.set('sort', sort);
        const response = await fetch(url.toString());
        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }
        const data = await response.json();
        setItems(data.items || []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 0);
        setCategories(data.categories || []);
        setAccessCounts(data.accessCounts || { free: 0, paid: 0 });
      } catch (error) {
        console.error('Error fetching resources:', error);
        // Fall back to sample data so the page still renders something
        setItems(sampleResources);
        setTotal(sampleResources.length);
        setTotalPages(1);
      } finally {
        setLoading(false);
      }
    };

    fetchResources();
  }, [page, search, category, filterType, sort]);

  // The API already applied the access and category filters across the whole
  // library, so `items` is the current page of results as-is.
  const filteredItems = items;

  

  return (
    <div className="flex flex-col min-h-screen">
      <Header />

      <SignInGate
        title="The whole resource library"
        blurb={`All ${RESOURCE_TOTAL.toLocaleString()} resources, searchable and matched to the standard you are teaching. Free — an account is all it takes.`}
      >
      {/*
        The title, the count and the search box, full width above the split.

        They used to sit inside the results column, which put the page's own
        name in the right-hand two thirds with the filter sidebar level with
        it -- the one page on the site whose h1 was not the first thing across
        the top. Lifting them out also gives the search box the full width it
        wants, and lets the washes run edge to edge the way they do on every
        other page.
      */}
      <section className="relative overflow-hidden px-5 md:px-8 py-10 md:py-12 bg-[linear-gradient(135deg,#FCF1F0_0%,#FBF0F4_30%,#F5F2FA_64%,#F0F6F9_100%)]">
        <ChevronField className="hidden lg:block absolute -right-14 -top-10 w-[380px] h-[380px]" opacity={0.3} />

        <div className="relative max-w-7xl mx-auto">
          <div className="inline-flex items-center rounded-full bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-wide text-coral-ink">
            Everything in one place
          </div>
          <ColorBar className="mt-3 mb-5" />

          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-[34px] md:text-4xl font-bold text-charcoal mb-2">Resource library</h1>
              <p className="text-text-body">
                {search || filterType !== 'all' || category !== 'all'
                  ? `${total.toLocaleString()} matching • ${RESOURCE_TOTAL.toLocaleString()} in the library`
                  : `${total.toLocaleString()} in the library`}
              </p>
            </div>
            {/* Only offered when there is something to clear — the button was
                previously always shown and wired to nothing at all. */}
            {(search || filterType !== 'all' || category !== 'all') && (
              <button
                onClick={() => {
                  setSearchInput('');
                  setSearch('');
                  setFilterType('all');
                  setCategory('all');
                  setPage(1);
                }}
                className="shrink-0 min-h-[40px] text-sm font-semibold text-charcoal bg-white border border-white px-4 rounded-full hover:-translate-y-0.5 transition-transform"
              >
                Clear filters ✕
              </button>
            )}
          </div>

          {/* Searches the whole library server-side, not the page on screen */}
          <div className="relative mt-6 max-w-3xl">
            <span
              aria-hidden="true"
              className="absolute left-5 top-1/2 -translate-y-1/2 text-text-faint"
            >
              ⌕
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by title, skill or purpose — try “fractions” or “phonics”"
              aria-label="Search the resource library"
              className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl border border-white bg-white text-[15px] text-charcoal placeholder:text-text-faint focus:outline-none focus:border-charcoal transition-colors"
              style={{ boxShadow: '0 10px 28px rgba(17,17,17,.07)' }}
            />
          </div>
        </div>
      </section>
      {/* The filters were a fixed 320px column beside the results at every
          width. On a phone that left the list 70px wide, so it ran off the
          side of the screen -- the library was the one page on the site you
          could not read on the thing most teachers open it on. Column on a
          phone, two columns from lg, and the filters are short enough
          (Category, five buckets) to sit above the results rather than
          needing a drawer of their own. */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar with filters */}
        <aside className="w-full lg:w-80 lg:flex-shrink-0 px-5 md:px-8 py-4 lg:py-8 border-b lg:border-b-0 lg:border-r border-border bg-white">
          {/* On a phone the filters are one closed line, so the page still
              opens on its own title and search box rather than on five
              checkboxes. The same markup, rendered twice: only one of the
              two is ever displayed, and both read the same state. */}
          <details className="disclosure lg:hidden">
            <summary className="cursor-pointer list-none py-2 text-sm font-bold uppercase tracking-[0.1em] text-charcoal">
              Filter by category
            </summary>
            <div className="pt-3">
          <div className="space-y-8">
            {/*
              The Access filter is hidden while everything is free. Free and
              All-Access were a real distinction when one of them cost money;
              offering it now sorts the library by a difference the visitor
              cannot act on. The state and the API parameter are left intact,
              so turning payments back on restores the filter with one change.
            */}
            {PAYMENTS_ENABLED && (
            <>
            {/* Access filter */}
            <div>
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-charcoal mb-3">Access</h3>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filterType === 'free'}
                    onChange={() => {
                      setFilterType(filterType === 'free' ? 'all' : 'free');
                      setPage(1);
                    }}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-charcoal">Free</span>
                  <span className="text-xs text-text-muted ml-auto">{accessCounts.free}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filterType === 'paid'}
                    onChange={() => {
                      setFilterType(filterType === 'paid' ? 'all' : 'paid');
                      setPage(1);
                    }}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-charcoal">All-Access</span>
                  <span className="text-xs text-text-muted ml-auto">{accessCounts.paid}</span>
                </label>
              </div>
            </div>
            </>
            )}

            {/* Category filter — five buckets covering the whole library */}
            <div>
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-charcoal mb-3">Category</h3>
              <div className="space-y-1">
                {categories.map((c) => (
                  <label
                    key={c.value}
                    className="flex items-center gap-2 cursor-pointer min-h-[36px] rounded-lg px-1 -mx-1 hover:bg-gray-050"
                  >
                    <input
                      type="checkbox"
                      checked={category === (c.slug ?? categorySlug(c.value))}
                      onChange={() => {
                        const slug = c.slug ?? categorySlug(c.value);
                        setCategory(category === slug ? 'all' : slug);
                        setPage(1);
                      }}
                      className="w-4 h-4 cursor-pointer"
                    />
                    {/* A tone per bucket, in logo order, so the filter row
                        and the shelf below it are one control by eye. */}
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          CATEGORY_DOTS[categoryIndex(c.value) % CATEGORY_DOTS.length],
                      }}
                    />
                    <span className="text-sm text-charcoal">{c.value}</span>
                    <span className="text-xs text-text-muted ml-auto">{c.count}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
            </div>
          </details>
          <div className="hidden lg:block">
          <div className="space-y-8">
            {/*
              The Access filter is hidden while everything is free. Free and
              All-Access were a real distinction when one of them cost money;
              offering it now sorts the library by a difference the visitor
              cannot act on. The state and the API parameter are left intact,
              so turning payments back on restores the filter with one change.
            */}
            {PAYMENTS_ENABLED && (
            <>
            {/* Access filter */}
            <div>
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-charcoal mb-3">Access</h3>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filterType === 'free'}
                    onChange={() => {
                      setFilterType(filterType === 'free' ? 'all' : 'free');
                      setPage(1);
                    }}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-charcoal">Free</span>
                  <span className="text-xs text-text-muted ml-auto">{accessCounts.free}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filterType === 'paid'}
                    onChange={() => {
                      setFilterType(filterType === 'paid' ? 'all' : 'paid');
                      setPage(1);
                    }}
                    className="w-4 h-4"
                  />
                  <span className="text-sm text-charcoal">All-Access</span>
                  <span className="text-xs text-text-muted ml-auto">{accessCounts.paid}</span>
                </label>
              </div>
            </div>
            </>
            )}

            {/* Category filter — five buckets covering the whole library */}
            <div>
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-charcoal mb-3">Category</h3>
              <div className="space-y-1">
                {categories.map((c) => (
                  <label
                    key={c.value}
                    className="flex items-center gap-2 cursor-pointer min-h-[36px] rounded-lg px-1 -mx-1 hover:bg-gray-050"
                  >
                    <input
                      type="checkbox"
                      checked={category === (c.slug ?? categorySlug(c.value))}
                      onChange={() => {
                        const slug = c.slug ?? categorySlug(c.value);
                        setCategory(category === slug ? 'all' : slug);
                        setPage(1);
                      }}
                      className="w-4 h-4 cursor-pointer"
                    />
                    {/* A tone per bucket, in logo order, so the filter row
                        and the shelf below it are one control by eye. */}
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          CATEGORY_DOTS[categoryIndex(c.value) % CATEGORY_DOTS.length],
                      }}
                    />
                    <span className="text-sm text-charcoal">{c.value}</span>
                    <span className="text-xs text-text-muted ml-auto">{c.count}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          </div>
        </aside>

        {/* min-w-0: without it the card grid's own minimum width keeps this
            column from shrinking, and it pushes out of the viewport instead. */}
        <main id="main" tabIndex={-1} className="flex-1 min-w-0 px-5 md:px-8 py-8">

          {/*
            Buttons rather than links. As links each one navigated to a URL it
            rebuilt from the filters alone, so choosing a sort order silently
            discarded whatever had been typed into search — and reloaded the
            whole page to do it. These behave like the sidebar checkboxes.
          */}
          <div className="flex gap-2 mb-6" role="group" aria-label="Sort resources">
            {[
              { value: 'newest', label: 'Newest' },
              { value: 'oldest', label: 'Oldest first' },
              { value: 'a-z', label: 'A–Z' },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => {
                  setSort(option.value);
                  setPage(1);
                }}
                aria-pressed={sort === option.value}
                className={`px-4 min-h-[40px] rounded-full text-sm font-semibold border transition-transform hover:-translate-y-0.5 ${
                  sort === option.value
                    ? 'bg-coral text-charcoal border-coral'
                    : 'bg-white text-charcoal border-hairline'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {/* Grid */}
          {loading ? (
            <div className="text-center py-16 rounded-3xl bg-wash-lavender border border-white">
              <p className="text-charcoal font-semibold mb-1">Loading resources…</p>
              <p className="text-sm text-text-muted">Fetching your resources from the library.</p>
            </div>
          ) : filteredItems.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
                {filteredItems.map((item) => (
                  <ResourceCard
                    key={item.id}
                    id={item.id}
                    title={item.title}
                    purpose={item.purpose || ""}
                    format={item.format || "Link"}
                    category={item.category}
                    grade_band={item.grade_band || "3-8"}
                    skill={item.skill || "General"}
                    youtube_id={item.youtube_id || ""}
                    published_at={typeof item.published_at === 'string' ? item.published_at : item.published_at?.toISOString()}
                    is_free={item.is_free}
                    thumbnail_url={item.thumbnail_url}
                  />
                ))}
              </div>

              {/* Pagination */}
              <div className="flex justify-center gap-2 mt-8">
                {page > 1 && (
                  <a
                    href={`/resources?page=${page - 1}`}
                    className="inline-flex items-center px-5 min-h-[44px] rounded-full bg-white border border-hairline font-semibold hover:-translate-y-0.5 transition-transform"
                  >
                    Previous
                  </a>
                )}
                <span className="inline-flex items-center px-4 text-sm text-text-muted">
                  Page {page} of {totalPages}
                </span>
                {page < totalPages && (
                  <a
                    href={`/resources?page=${page + 1}`}
                    className="inline-flex items-center px-5 min-h-[44px] rounded-full bg-coral-ink text-white font-semibold hover:bg-coral-ink-press transition-colors"
                  >
                    Show 30 more
                  </a>
                )}
              </div>
            </>
          ) : (
            <div className="text-center py-16 rounded-3xl bg-wash-coral border border-white">
              <p className="text-charcoal font-semibold mb-1">No resources found</p>
              <p className="text-sm text-text-muted">Try adjusting your search or filters.</p>
            </div>
          )}
        </main>
      </div>
      </SignInGate>

      <Footer />
    </div>
  );
}

export default function ResourcesPage() {
  return (
    <Suspense fallback={<div className="flex flex-col min-h-screen"><div className="flex-1 px-5 md:px-8 py-8"><div className="h-64 bg-gray-100 rounded-lg animate-pulse"></div></div></div>}>
      <ResourcesContent />
    </Suspense>
  );
}
