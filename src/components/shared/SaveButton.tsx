"use client";

import { useEffect, useRef, useState } from "react";
import { useShelf, type SaveOutcome } from "@/lib/hooks/useShelf";

/**
 * The bookmark toggle on a resource card.
 *
 * It renders nothing when there is no YouTube id. That is not a detail: the
 * shelf is keyed by youtube_id, so roughly one resource in twenty cannot be
 * saved at all, and offering a button that always fails is worse than offering
 * none. The 404 branch below is the backstop for the ones that carry an id the
 * resources table has never seen, which cannot be told apart from here.
 *
 * Cards are wrapped in an <a>, so every click has to be stopped from
 * navigating before it does anything else.
 */
export default function SaveButton({
  youtubeId,
  title,
  variant = "icon",
}: {
  youtubeId?: string | null;
  title: string;
  variant?: "icon" | "labelled";
}) {
  const { isSaved, toggle, ready, signedIn } = useShelf();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (!youtubeId) return null;

  const saved = isSaved(youtubeId);

  const say = (text: string) => {
    setMessage(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 2600);
  };

  const onClick = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    if (!signedIn) {
      // Saving needs an account, and an account is free. Send them to get one
      // rather than explaining why the button did nothing.
      window.location.href = "/auth/signin";
      return;
    }

    setBusy(true);
    const outcome: SaveOutcome = await toggle(youtubeId);
    setBusy(false);

    if (outcome === "unavailable") say("This one cannot be saved yet");
    else if (outcome === "error") say("That did not save — try again");
    else if (outcome === "removed") say("Removed from your shelf");
    else if (outcome === "saved") say("Saved to your shelf");
  };

  const label = saved ? `Remove ${title} from your shelf` : `Save ${title} to your shelf`;

  if (variant === "labelled") {
    return (
      <div className="relative inline-flex">
        <button
          type="button"
          onClick={onClick}
          disabled={busy}
          aria-pressed={saved}
          aria-label={label}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-charcoal hover:border-charcoal transition-colors disabled:opacity-60"
        >
          <BookmarkIcon filled={saved} />
          {saved ? "Saved" : "Save"}
        </button>
        {message && <Flash>{message}</Flash>}
      </div>
    );
  }

  return (
    <div className="absolute top-2 left-2 z-10">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-pressed={saved}
        aria-label={label}
        title={label}
        className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors disabled:opacity-60 ${
          saved
            ? "bg-charcoal border-charcoal text-white"
            : "bg-white/90 border-white/90 text-charcoal hover:bg-white"
        }`}
        // Until the shelf has loaded, an unsaved-looking button would be a
        // guess. Dimming it slightly is honest and stops the flicker from
        // unsaved to saved a moment later.
        style={ready ? undefined : { opacity: 0.75 }}
      >
        <BookmarkIcon filled={saved} />
      </button>
      {message && <Flash>{message}</Flash>}
    </div>
  );
}

function Flash({ children }: { children: React.ReactNode }) {
  return (
    <span
      role="status"
      className="absolute left-0 top-[calc(100%+6px)] whitespace-nowrap rounded-md bg-charcoal px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg z-20"
    >
      {children}
    </span>
  );
}

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      className="w-4 h-4"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  );
}
