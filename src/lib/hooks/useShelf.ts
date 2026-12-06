"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/providers/AuthProvider";

/**
 * The set of resources this teacher has saved, shared by every card on the page.
 *
 * Module-level rather than a provider so no layout had to change, and so the
 * thirty cards of a library page read one fetch between them instead of thirty.
 * Everything is keyed by YouTube id, because that is the only key the Google
 * Sheet list and the resources table share -- see /api/planner/save for why.
 */

type Shelf = ReadonlySet<string>;

const EMPTY: Shelf = new Set<string>();

/** null means "not loaded yet", which is different from "loaded and empty". */
let shelf: Shelf | null = null;
/** The access token the current shelf belongs to, so one teacher never sees another's. */
let loadedFor: string | null = null;
let inFlight = false;

const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function setShelf(next: Shelf | null) {
  shelf = next;
  for (const fn of listeners) fn();
}

/** Stable between emits, which is what useSyncExternalStore requires. */
const getSnapshot = () => shelf;
const getServerSnapshot = (): Shelf | null => null;

function without(set: Shelf | null, id: string): Shelf {
  const next = new Set(set ?? EMPTY);
  next.delete(id);
  return next;
}

function including(set: Shelf | null, id: string): Shelf {
  const next = new Set(set ?? EMPTY);
  next.add(id);
  return next;
}

export type SaveOutcome = "saved" | "removed" | "signed-out" | "unavailable" | "error";

export function useShelf() {
  const { session } = useAuth();
  const token = session?.access_token ?? null;
  const saved = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    if (!token) {
      // Signed out. Forget the shelf rather than leaving the last teacher's on
      // screen -- on a shared classroom machine that is somebody else's list.
      if (loadedFor !== null || shelf !== null) {
        loadedFor = null;
        setShelf(null);
      }
      return;
    }

    if (loadedFor === token || inFlight) return;

    inFlight = true;
    let cancelled = false;

    fetch("/api/planner/saved", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data) => {
        if (cancelled) return;
        loadedFor = token;
        setShelf(
          new Set(
            ((data?.items ?? []) as { youtube_id?: string }[])
              .map((item) => item.youtube_id)
              .filter((id): id is string => Boolean(id))
          )
        );
      })
      .catch(() => {
        // An unreachable shelf shows as empty rather than as a spinner that
        // never stops. The buttons still work; the first save corrects it.
        if (!cancelled) setShelf(EMPTY);
      })
      .finally(() => {
        inFlight = false;
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const isSaved = useCallback(
    (youtubeId?: string | null) => Boolean(youtubeId && saved?.has(youtubeId)),
    [saved]
  );

  /**
   * Flip one resource on or off the shelf.
   *
   * The set moves first and is put back if the request fails, so the button
   * answers the click immediately. Without that the whole card sits dead for
   * the length of a round trip and teachers click it twice.
   */
  const toggle = useCallback(
    async (youtubeId: string): Promise<SaveOutcome> => {
      if (!token) return "signed-out";

      const was = Boolean(shelf?.has(youtubeId));
      setShelf(was ? without(shelf, youtubeId) : including(shelf, youtubeId));

      const undo = () =>
        setShelf(was ? including(shelf, youtubeId) : without(shelf, youtubeId));

      try {
        const res = await fetch("/api/planner/save", {
          method: was ? "DELETE" : "POST",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ youtube_id: youtubeId }),
        });

        if (!res.ok) {
          undo();
          return res.status === 404 ? "unavailable" : "error";
        }
        return was ? "removed" : "saved";
      } catch {
        undo();
        return "error";
      }
    },
    [token]
  );

  return {
    saved,
    isSaved,
    toggle,
    /** False until the first load lands, so buttons can avoid flashing "unsaved". */
    ready: saved !== null,
    signedIn: Boolean(token),
  };
}
