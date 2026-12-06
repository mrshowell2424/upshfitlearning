# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Critical Notes on Next.js Version

**This version has breaking changes — APIs, conventions, and file structure may all differ from your training data.** Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices. Always check Next.js 16.2 docs for current API signatures.

## Development Setup & Commands

### Prerequisites
- **Bun** runtime (used instead of npm/yarn/pnpm)
- **PostgreSQL** database (use Supabase free tier)
- Environment variables in `.env.local` (see `.env.example`)

### Starting Development
```bash
bun run dev
# Starts dev server at http://localhost:3000 with HMR
```

### Common Commands
- `bun run build` — build production bundle
- `bun run start` — run production server
- `bun run lint` — lint with ESLint
- `bun run test` — run unit tests with Vitest
- `bun run test:ui` — Vitest with UI dashboard
- `bun run test:coverage` — coverage report
- `bun run test:e2e` — Playwright end-to-end tests
- `bun run test:e2e:ui` — e2e tests with UI
- `bun run db:push` — sync Drizzle schema with database
- `bun run db:seed` — seed resources from Google Sheets
- `bun run db:seed:standards` — seed standards data

### Dev Server (CLI)
Configured in `.claude/launch.json` with name `"upshift"`. When using the Browser pane, start with:
```
preview_start({name: "upshift"})
```

## Tech Stack

- **Framework**: Next.js 16.2 (App Router) with React 19
- **Language**: TypeScript 5
- **Database**: PostgreSQL via Supabase
- **ORM**: Drizzle ORM with drizzle-kit
- **Auth**: Supabase Auth (OAuth)
- **Styling**: Tailwind CSS 4
- **Testing**: Vitest + Testing Library (unit), Playwright (e2e)
- **AI**: Anthropic Claude API
- **Payments**: Stripe
- **Data Loading**: Google Sheets CSV export + in-memory caching

## Project Architecture

### Directory Structure

Regenerated from disk 2026-12-06. Route counts and file counts are given where
listing every entry would be noise; everything named below exists.

```
src/
├── app/                   # Next.js 16 App Router. NO route groups -- 36 flat
│   │                      # route directories, so the URL is the folder name.
│   ├── layout.tsx         # Root layout
│   ├── page.tsx           # Home
│   ├── globals.css        # The only stylesheet
│   ├── robots.ts          # NOTE: Cloudflare prepends its own block in prod
│   ├── sitemap.ts
│   ├── icon.svg, apple-icon.png
│   │
│   ├── api/               # 14 route groups
│   │   ├── admin/  auth/  costs/  health/  lounge/  match/
│   │   ├── resources/  search-standards/  stripe/  webhooks/
│   │   ├── design-thinking/  generate-lesson/
│   │   ├── materials/     # [...path] -- gated per user, never cache
│   │   └── planner/       # save/ (POST, DELETE) and saved/ (GET), bearer-gated
│   │
│   ├── planner/           # "Your shelf" -- saved resources
│   ├── shelf/             # 307 to /planner
│   ├── resources/         # Library index + [id] detail
│   ├── auth/  lounge/  match/  courses/  pricing/  success/
│   ├── about/  contact/  mission/  services/  privacy/  terms/
│   ├── science-of-reading/  math/  pbl/  behavior/  design-thinking/
│   ├── learning-science/  fluency/  heart-words/  morphology/
│   ├── passages/  practice/  reading/  review/  sentence-lab/
│   ├── spelling/  vocabulary/  word-ladders/  writing/
│   └── benchmark/  og-packs/  videos/
│
├── components/
│   └── shared/            # The only subfolder. Header, Footer, HeaderSearch,
│                          # ResourceCard, SaveButton, SignInGate, UserMenu,
│                          # MaterialsPass, OrgDetails, PolicyPage,
│                          # PreviewTierToggle, UpgradeModal
│
├── lib/
│   ├── auth/              # index.ts, entitlement.ts, session-user.ts,
│   │                      # materials-gate.ts, materials-pass.ts
│   ├── db/                # index.ts (client), schema.ts (Drizzle)
│   ├── hooks/             # useShelf.ts, useSubscription.ts, useStoredValue.ts
│   ├── constants/         # access, learning-science, metadata, org,
│   │                      # policies, totals
│   ├── utils/             # resources.ts (Google Sheets -> memory),
│   │                      # standards.ts, unpack.ts, substack.ts,
│   │                      # site-origin.ts, webhook-signature.ts,
│   │                      # analytics-engine.ts, cost-monitoring.ts
│   ├── access.ts
│   ├── articles-by-grade.ts
│   └── materials-toolbar.ts
│
└── providers/
    └── AuthProvider.tsx   # The only provider

tests/
├── unit/                  # 15 files, incl. fixtures/
└── e2e/                   # 3 Playwright specs

scripts/                   # ~140 files: build-*.mjs generate content,
                           # check-*.mjs assert it, seed-*.ts load Postgres,
                           # plus the JSON each build step emits
content-reading-materials/ # 413 entries -- source for seed-reading-materials.ts
public/                    # brand/, og/, previews/ and loose svgs
docs/                      # guides/ plus phase summaries and schema notes
.github/workflows/         # production-check.yml
_archive/                  # design handoff, prototype, Substack images
```

**Directories this file used to claim, which do not exist:** `src/features/`
(and its `auth/ resources/ lessons/ standards/ payments/`), `src/components/ui/`,
`src/components/auth/`, `src/components/resources/`, `src/components/admin/`,
`src/lib/api/`, `src/lib/types/`, `tests/integration/`, and the `(public)`,
`(auth)` and `(app)` route groups. Nothing imports from any of them. Treat a
path containing one as a sign the tree was read rather than the disk.

### Key Pages & Routes

| Path | Purpose | Auth |
|------|---------|------|
| `/` | Home page | Public |
| `/resources` | Resource library with filters | Public |
| `/resources/[id]` | Resource detail | Public |
| `/auth/signin` | Sign in page | Public |
| `/auth/signup` | Sign up page | Public |
| `/auth/callback` | OAuth callback | Public |
| `/planner` | Saved resources, "Your shelf" | Reachable by anyone; shows a sign-in panel |
| `/shelf` | 307 to `/planner` | Public |
| `/match/[code]` | Standard matching tool | Premium |
| `/lounge` | Community features | Reachable by anyone |
| `/admin/dashboards` | Analytics dashboards | Admin |
| `/api/resources` | Resource list endpoint | Public |
| `/api/planner/saved` | One teacher's shelf | Bearer token required |
| `/api/planner/save` | Save / unsave, POST and DELETE | Bearer token required |

The Auth column is about what the route *does*, not what was intended. Checked
2026-12-06: `/planner` and `/lounge` both answer an anonymous request with a
200 — neither is gated at the edge or in middleware, and each decides what to
render client-side once it knows who is asking. `/planner` was a static stub
promising a planner it had no way to fill until the shelf was folded into it;
it now renders the saved-resources page, and `/shelf`, which carried that page
for about half an hour on 2026-12-06, redirects to it.

## Data Model

### Core Tables (Drizzle ORM)

**resources** — Teacher resources (videos, lesson plans, guides, etc.)
- `id` (uuid, pk)
- `title`, `purpose`, `summary` — metadata
- `format` — "Video", "Lesson Plan", "Anchor Chart", etc.
- `grade_band` — "K-2", "3-5", "6-8", etc.
- `skill` — learning target
- `youtube_id` — for embedded videos
- `is_free` — access tier
- `published_at`, `created_at`

**standards** — Educational learning standards (K.CC.A, RF.2.3, etc.)
- `code` (varchar, unique)
- `name`, `plain_reading`, `learning_target`
- `skills`, `science_tags`, `match_keys` — jsonb arrays
- `created_at`

**standard_unpacks** — Detailed breakdowns of standards
- Contains `verbs`, `concepts`, `vocabulary`, `prior_skills`
- `ladder` — progression descriptors
- `mastery_statement` — unpacked learning target

**lesson_blueprints** — Pre-built lesson structures tied to standards
- `steps` — lesson sequence with timing and descriptions
- `success_criteria`, `assessment`, `why_it_works` — instruction details
- `tech`, `ai_prompts` — resource recommendations

**courses** — Bundled learning paths
- `track`, `lesson_count`, `duration`
- `is_free` — access tier

### View Models in Code
Types are defined in `lib/resources.ts` and component interfaces. Resource interface:
```typescript
interface Resource {
  id: string
  title: string
  purpose: string
  format: string
  grade_band: string
  skill: string
  is_free: boolean
  published_at: string | Date
  thumbnail_url?: string
}
```

## Authentication & Authorization

Supabase Auth with OAuth (Magic Link, Google, etc.):
- Client: `src/lib/auth/index.ts` exports `supabase` instance and helpers
- `getCurrentUser()` — fetch logged-in user
- `getSubscription(userId)` — fetch user's tier + status
- Tier system: `"free"` | `"pro"` | `"school"`
- Feature gates via `isPremium()`, `canGenerateLessons()`, `canAccessPlanner()`
- Context provider: `src/providers/AuthProvider.tsx` — wraps app with session context

Subscriptions table in Supabase (RLS-protected):
- `user_id`, `tier`, `status`, `created_at`, `renews_at`

## Database & ORM

**Drizzle ORM** with PostgreSQL:
- Schema in `src/lib/db/schema.ts` — all table definitions
- Database client in `src/lib/db/index.ts`
- Migrations stored in `drizzle/` (auto-generated by drizzle-kit)
- Config: `drizzle.config.ts`

**Managing Schema Changes**
1. Edit table definitions in `src/lib/db/schema.ts`
2. Generate migration: `bun run db:push`
3. Drizzle prompts for migration name and applies it
4. Changes sync across all environments

**Data Loading Pattern**
- Resources load from Google Sheets CSV export (cached in memory)
- `src/lib/utils/resources.ts:fetchGoogleSheetResources()` — fetch and parse CSV
- API endpoint `src/app/api/resources/route.ts` — serves paginated/filtered results
- Fallback to sample data if Google Sheets unavailable

## Styling & Design

**Tailwind CSS 4** with custom theme:
- Config in `tailwind.config.ts`
- Fonts: Poppins (from Google Fonts)
- Custom color tokens used: `charcoal`, `coral`, `coral-press`, `text-muted`, `border`, `hairline`
- Utility patterns: `flex`, `grid`, `gap-`, `rounded-`, `px-`, `py-`

**File Patterns**
- All styles inline with Tailwind classes (no separate CSS files except `globals.css`)
- Responsive design via `md:`, `lg:` breakpoints
- Dark mode via `prefers-color-scheme` media queries (if implemented)

## Component Architecture

**Key Shared Components** (in `src/components/shared/`)
- `Header.tsx` — site navigation
- `Footer.tsx` — site footer
- `ResourceCard.tsx` — resource item display

**Component Organization**
- `src/components/shared/` — all 12 of them. There is no `ui/`, `auth/`,
  `resources/` or `admin/` subfolder; everything shared lives in one flat
  directory, and the file name is how you find it.

**Component Patterns**
- Use `'use client'` at top of interactive components
- Prop types defined inline or in interfaces
- Suspense boundaries for async content (see `src/app/` examples)
- URL search params via `useSearchParams()` hook
- Custom hooks from `src/lib/hooks/`

## API Route Conventions

**Pattern** (`src/app/api/[feature]/[action]/route.ts`)
- Named exports: `GET`, `POST`, `PUT`, `DELETE`
- Accept `NextRequest`, return `NextResponse`
- Handle errors with try/catch, return `{ error: string, status: 5xx }`
- Log errors to console for debugging
- Import utilities from `@/lib/` (using path alias)

**Resource Endpoint** (`src/app/api/resources/route.ts`)
- Query params: `page`, `search`
- Returns: `{ items, total, page, pageSize, totalPages }`
- Supports search across title, purpose, skill
- Uses `@/lib/utils/resources` for data loading

## Testing

**Unit Tests (Vitest)**
- Files: `tests/unit/**/*.test.ts(x)`
- Run: `bun run test` or `bun run test:watch`
- Dashboard: `bun run test:ui` (opens browser)
- Coverage: `bun run test:coverage`
- Fixtures: `tests/unit/fixtures/`

**Integration Tests**
- None. `tests/integration/` does not exist, and `bun run test` only globs
  `tests/unit/`. Integration-shaped checks live in `scripts/check-*.mjs`,
  which assert the generated content, and in the e2e specs.

**End-to-End Tests (Playwright)**
- Files: `tests/e2e/**/*.spec.ts`
- Config: `playwright.config.ts`
- Run: `bun run test:e2e` or `bun run test:e2e:ui`
- Target: http://localhost:3000

## Important Environment Variables

See `.env.example` for template. Required:
- `DATABASE_URL` — PostgreSQL connection string (Supabase)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Auth & data
- `ANTHROPIC_API_KEY` — Claude API access
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY` — Payments
- `STRIPE_WEBHOOK_SECRET` — Stripe event validation

Development `.env.local` should never be committed.

## Debugging & Common Issues

**Dev Server Won't Start**
- Ensure Bun is installed: `bun --version`
- Check `.env.local` has all required vars from `.env.example`
- Clear `.next/` and restart: `rm -rf .next && bun run dev`

**Google Sheets Data Not Loading**
- Check the sheet ID in `lib/resources.ts`
- Sheet must be publicly readable (CSV export accessible)
- Look for console warnings like "No resources loaded from Google Sheets"
- Fall back to sample data is logged

**Database Connection Issues**
- Verify `DATABASE_URL` points to live Supabase instance
- Test with: `bun run db:push` (will error clearly if URL wrong)
- Check Supabase dashboard for active connections

**Type Errors with Next.js APIs**
- Always check `node_modules/next/dist/docs/` for current signatures
- Common breaking changes: hook names, config shape, middleware setup
- Read deprecation warnings in build output

## Conventions & Patterns

**Import Aliases**

There is exactly one, in `tsconfig.json`: `@/*` maps to `./src/*`. So
`@/app/`, `@/components/`, `@/lib/` and `@/providers/` are not four aliases,
they are four folders reached through the same wildcard, and a new top-level
folder under `src/` is importable the moment it exists with no config change.
`@/features/` resolves to nothing -- that directory does not exist and nothing
imports from it.

- Example: `import { supabase } from '@/lib/auth'`

**Naming**
- Components: PascalCase (`ResourceCard.tsx`)
- Page files: lowercase (`page.tsx`, `layout.tsx`)
- Utilities: camelCase (`fetchResources.ts`, `useSubscription.ts`)
- Types/interfaces: PascalCase (`Resource`, `UserProfile`)
- Constants: UPPER_SNAKE_CASE

**Code Style**
- Always use `@/` path alias for imports (configured in `tsconfig.json`)
- Prefer const, destructure where clear
- TypeScript with `@ts-nocheck` only when absolutely necessary (document why)
- No async function names that imply they're callable immediately (`fetchX` is fine)

**Client vs Server**
- Default to Server Components (no directive needed)
- Add `'use client'` only for interactivity (state, hooks, event listeners)
- API calls from pages typically fetch client-side (in useEffect)
- Use `@/lib/auth` for authenticated requests

**Filtering & Search**
- URL-driven state: filters go in searchParams (e.g., `?page=2&filter=free&purpose=X`)
- Page components read params with `useSearchParams()` hook
- Filtering happens in-memory after fetch (for now)

**Feature-Specific Code**
- There is no `src/features/`. Domain logic lives in `src/lib/` — by concern
  (`auth/`, `db/`, `hooks/`, `utils/`, `constants/`), not by feature — and
  route-specific logic sits in the route's own folder under `src/app/`.
- No barrel re-exports. `src/lib/auth/index.ts` and `src/lib/db/index.ts` are
  the only `index.ts` files and both define their exports directly, so
  `@/lib/auth` is a module, not a re-export surface. Everything else is
  imported by file name (`@/lib/auth/session-user`).

## Deployment

- **Production host: `https://hub.upshiftlearning.com`.** Push to `main` and the
  deploy follows on its own; it has been live within a couple of minutes.
- **Served by Cloudflare through OpenNext**, not Vercel — the response carries
  `x-opennext: 1`, `server: cloudflare`. Nothing in the repo configures any of
  it: no `wrangler` config, no `open-next` config, no workflow, no deploy
  script. It is set up outside the tree, so this entry is the only record of it.
- **The Cloudflare account is on a free Business plan through Project Galileo**
  (accepted December 2026). That changes what the dashboard offers, not what
  this repo builds: WAF custom rules, rate limiting rules and managed rulesets
  are available where they were not before. Participant support goes to
  `galileosupport@cloudflare.com`, not the ordinary support queue.
- **Do not enable Cache Everything, and do not cache a gated API.** The only
  paths that can hand one teacher's data to another are
  `/api/materials/[...path]` and `/api/planner/saved`. Both are gated per user,
  both say so in their own `cache-control`, and neither may be cached at the
  edge. OpenNext already handles this app's caching; Cloudflare's own Galileo
  guide recommends Cache Everything, and that recommendation does not apply
  here.

  **It is the APIs, not the pages.** This entry used to name `/planner` and
  `/lounge` as authenticated pages to keep out of the cache. Both were wrong,
  checked 2026-12-06: each returns 200 to an anonymous request and already
  carries `cache-control: s-maxage=31536000`, a year at the edge. They are
  client components whose SSR HTML is identical for every visitor — the
  per-teacher part arrives afterwards from the bearer-gated API — so caching
  the HTML is correct and costs nothing. A Cloudflare bypass rule written from
  the old list would have protected two pages that need nothing and left
  `/api/planner/saved` uncovered.
- **A managed WAF ruleset goes in Log mode first.** `/api/stripe/webhooks` and
  `/api/webhooks/substack` are machine POSTs from outside, carrying a signature
  header rather than a session cookie, which is the exact shape managed rules
  and bot-score filters reject. Blocking requests
  scoring under 30, which the Galileo guide suggests, breaks both on the first
  request. Deploy with action Log, watch Security Events, add exceptions for
  those two paths, then switch to Block. Payments fail silently when this is
  wrong, so no one finds out from the site.
- **`https://upshiftlearning.org` is not the app.** It is the marketing site,
  and it answers every path — `/word-ladders`, `/practice`, anything at all —
  with the same 14.6 KB page and a 200. A post-deploy check pointed there cannot
  do anything but report a false negative, which is exactly what it did once.
- **Grep a URL that carries content.** Several pages take what they render from
  the query string: `/word-ladders` is the pattern index and holds no clue text,
  while `/word-ladders?p=long-i` holds the ladder. A bare route is the wrong
  thing to assert against.
- **Production `robots.txt` is not what `src/app/robots.ts` emits.** Cloudflare
  prepends a managed block, fenced by `# BEGIN Cloudflare Managed content` and
  `# END Cloudflare Managed Content`: a `Content-Signal` line, its own
  `User-agent: *` with `Allow: /`, then about 31 named AI training crawlers
  (GPTBot, ClaudeBot, Google-Extended, CCBot, Bytespider, Amazonbot and the
  rest) each with `Disallow: /`. The app's own group is appended after it, so
  production has **two** `User-agent: *` groups where localhost has one. Those
  31 bare `Disallow: /` lines look like the whole site is de-indexed; read the
  `User-agent` line above each one before raising an alarm. Googlebot merges
  groups sharing a user-agent and takes the most specific rule, so
  `Disallow: /planner` still wins -- but a crawler that reads only the first
  matching group sees Cloudflare's bare `Allow: /`. That is why every page
  meant to stay out of search also carries `robots: { index: false }` in its
  own metadata, and why it must keep carrying it: the robots.txt group is not
  guaranteed to be the one a crawler reads. Never assert anything about
  robots.txt from the dev server; fetch production.
- Lesson pages are a separate matter: they come out of the `reading_materials`
  table, so `bun --env-file=.env.local run scripts/seed-reading-materials.ts`
  puts them live immediately and no deploy is involved. Only the Next pages wait
  on the build.
- **Production Build**: `bun run build && bun run start`
- **Environment**: Production `.env` must have real API keys, Supabase credentials
- See `DEPLOYMENT_GUIDE.md` and `DEPLOYMENT_PLAYBOOK.md` for full runbooks

## Quick File Location Reference

| Task | Location |
|------|----------|
| Add a new page | `src/app/[route]/page.tsx` — no route group; the folder is the URL |
| Add an API endpoint | `src/app/api/[feature]/[action]/route.ts` |
| Create a component | `src/components/shared/[Name].tsx` — the only subfolder |
| Add a hook | `src/lib/hooks/use[Name].ts` |
| Add auth logic | `src/lib/auth/index.ts` |
| Database queries | `src/app/api/` (fetch in API route or server action) |
| Add a constant | `src/lib/constants/[name].ts` |
| Add a type | Next to what it types — there is no `src/lib/types/` |
| Write tests | `tests/unit/[feature].test.ts` or `tests/e2e/[feature].spec.ts` |

## Documentation

All documentation organized in `docs/`:
- `docs/guides/` — How-to guides and references (DEPLOYMENT_GUIDE, TESTING, etc.)
- `docs/` — Phase summaries and project history
- Original code at `docs/AGENTS.md` for Next.js version warnings

Archive of reference materials in `_archive/`:
- Design handoff files
- Substack images
- Prototypes
- Original zip backup
