"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/components/shared/Header";
import Footer from "@/components/shared/Footer";
import ResourceCard from "@/components/shared/ResourceCard";
import SaveButton from "@/components/shared/SaveButton";
import { useAuth } from "@/providers/AuthProvider";
import { useShelf } from "@/lib/hooks/useShelf";

/**
 * Everything this teacher has saved -- the planner.
 *
 * This used to be two pages making the same promise. /planner was a static
 * stub that said "start saving resources from the Resource Library to
 * organize them here" and had no way to do it; /shelf did the work. They are
 * one page now, on the older route, and /shelf redirects here.
 *
 * The shelf wording stays in the UI on purpose: every save button on the site
 * says "Save X to your shelf", and a page headed "My Planner" would put the
 * teacher back to guessing where a saved thing went.
 *
 * The list comes from the server once; after that the shelf store owns what is
 * on it, so unsaving something here removes the card immediately instead of
 * leaving it sitting there until a reload.
 */

interface ShelfItem {
  id: string | null;
  title: string;
  purpose: string;
  format: string;
  grade_band: string;
  skill: string;
  is_free: boolean;
  published_at: string | null;
  thumbnail_url?: string;
  youtube_id?: string;
  saved_at: string | null;
  in_library: boolean;
}

export default function PlannerPage() {
  const { session, isLoading: authLoading } = useAuth();
  const { isSaved, ready } = useShelf();
  const token = session?.access_token ?? null;

  // The loaded list remembers whose token it came from. Deriving the visible
  // list from that comparison, rather than clearing state when the token goes
  // away, keeps the effect free of synchronous setState -- and closes a real
  // gap: sign out, sign in as someone else, and for the length of one fetch
  // the previous teacher's shelf would otherwise still be on screen. On a
  // shared classroom machine that is somebody else's list.
  const [loaded, setLoaded] = useState<
    { token: string; items: ShelfItem[]; failed: boolean } | null
  >(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch("/api/planner/saved", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (!cancelled) {
          setLoaded({ token, items: (data?.items ?? []) as ShelfItem[], failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded({ token, items: [], failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const mine = loaded && loaded.token === token ? loaded : null;
  const items = mine?.items ?? null;
  const failed = mine?.failed ?? false;

  // Once the store has loaded, it is the truth about what is on the shelf --
  // that is what makes an unsave here take effect at once. Before it loads,
  // the server's list stands, so nothing flashes away and back.
  const visible = (items ?? []).filter((item) =>
    ready ? isSaved(item.youtube_id) : true
  );

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />

      <main id="main" tabIndex={-1} className="flex-1 px-5 md:px-8 py-10 max-w-6xl mx-auto w-full">
        <h1 className="text-[32px] md:text-[40px] font-bold text-charcoal mb-2">Your shelf</h1>
        <p className="text-text-muted mb-8">
          Everything you have saved from the library, newest first.
        </p>

        {authLoading ? (
          <Panel>Checking your account…</Panel>
        ) : !token ? (
          <Panel>
            <p className="mb-4 font-semibold text-charcoal">Sign in to see your shelf</p>
            <p className="mb-5">
              Saving is free — an account is all it takes, and your shelf follows you
              between school and home.
            </p>
            <Link
              href="/auth/signin"
              className="inline-flex items-center min-h-[44px] px-5 rounded-lg text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--color-coral-ink)" }}
            >
              Sign in
            </Link>
          </Panel>
        ) : items === null ? (
          <Panel>Loading your shelf…</Panel>
        ) : failed ? (
          <Panel>
            <p className="mb-2 font-semibold text-charcoal">Your shelf did not load</p>
            <p>Nothing has been lost. Reload the page and it should come back.</p>
          </Panel>
        ) : visible.length === 0 ? (
          <Panel>
            <p className="mb-4 font-semibold text-charcoal">Nothing saved yet</p>
            <p className="mb-5">
              Use the bookmark on any card in the library and it will land here.
            </p>
            <Link
              href="/resources"
              className="inline-flex items-center min-h-[44px] px-5 rounded-lg text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--color-coral-ink)" }}
            >
              Browse the library
            </Link>
          </Panel>
        ) : (
          <>
            <p className="text-sm text-text-muted mb-5">
              {visible.length} saved {visible.length === 1 ? "resource" : "resources"}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visible.map((item) =>
                item.in_library && item.id ? (
                  <ResourceCard
                    key={item.youtube_id ?? item.id}
                    id={item.id}
                    title={item.title}
                    purpose={item.purpose || ""}
                    format={item.format || "Link"}
                    grade_band={item.grade_band || "3-8"}
                    skill={item.skill || "General"}
                    youtube_id={item.youtube_id || ""}
                    published_at={item.published_at ?? undefined}
                    is_free={item.is_free}
                    thumbnail_url={item.thumbnail_url}
                  />
                ) : (
                  <WithdrawnCard key={item.youtube_id ?? item.title} item={item} />
                )
              )}
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[16px] border-2 border-hairline p-8 text-text-muted">{children}</div>
  );
}

/**
 * Something saved before it left the library.
 *
 * It keeps its place rather than vanishing — a shelf that silently loses items
 * is one nobody trusts — but it does not pretend to be a link, because the
 * detail page resolves against the sheet and this is no longer in it.
 */
function WithdrawnCard({ item }: { item: ShelfItem }) {
  return (
    <div className="rounded-[14px] overflow-hidden bg-white border border-border opacity-80">
      <div className="relative w-full aspect-video bg-gray-100 flex items-center justify-center">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-text-faint">
          No longer in the library
        </span>
        <SaveButton youtubeId={item.youtube_id} title={item.title} />
      </div>
      <div className="p-4 h-32 flex flex-col">
        <h3 className="text-[15.5px] font-semibold text-charcoal mb-1 line-clamp-2">
          {item.title}
        </h3>
        <p className="text-[12px] text-text-muted mt-auto">
          Saved, then withdrawn by Upshift. Remove it with the bookmark.
        </p>
      </div>
    </div>
  );
}
