"use client";

import { useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import SaveButton from "@/components/shared/SaveButton";

interface ResourceCardProps {
  id: string;
  title: string;
  purpose: string;
  format: string;
  grade_band: string;
  skill: string;
  youtube_id: string;
  published_at?: string;
  is_free: boolean;
  thumbnail_url?: string;
}

export default function ResourceCard({
  id,
  title,
  purpose,
  format,
  grade_band,
  skill,
  youtube_id,
  published_at,
  is_free,
  thumbnail_url,
}: ResourceCardProps) {
  const { isPremium } = useAuth();

  /**
   * One format, one colour, used by both the chip and the placeholder.
   *
   * These were two maps before, and they had already drifted: the placeholder
   * keyed on "Worksheet" while the chip keyed on "Sheet", so whichever name
   * the sheet actually uses, one of the two fell through to grey. The chip map
   * was the worse loss -- it was computed on every card and never rendered,
   * because the chip it was written for is not in the markup at all.
   *
   * The kit gives four hues and these are six formats, so amber stays on as
   * the fifth and Link keeps the neutral. Every pair clears AA on its wash,
   * which is why the chip takes the ink and never white.
   */
  const FORMATS: Record<string, { wash: string; ink: string; tint: string }> = {
    Video: { wash: "bg-wash-pink", ink: "text-pink-ink", tint: "#F3D8E2" },
    Slides: { wash: "bg-wash-teal", ink: "text-teal-ink", tint: "#D6E8EE" },
    Doc: { wash: "bg-wash-amber", ink: "text-amber-ink", tint: "#FFF3DE" },
    Sheet: { wash: "bg-wash-coral", ink: "text-coral-ink", tint: "#F8D9D5" },
    Worksheet: { wash: "bg-wash-coral", ink: "text-coral-ink", tint: "#F8D9D5" },
    Guide: { wash: "bg-wash-lavender", ink: "text-lavender-ink", tint: "#E4DDF2" },
    Link: { wash: "bg-gray-100", ink: "text-gray-700", tint: "#E9E9E9" },
  };
  const tone = FORMATS[format] ?? FORMATS.Link;

  const thumbnailUrl = thumbnail_url || (youtube_id ? `https://i.ytimg.com/vi/${youtube_id}/mqdefault.jpg` : undefined);

  /**
   * How wide the picture actually is inside its thumbnail, once the black
   * bars are taken off. Null until measured, and null forever for a thumbnail
   * that has no bars.
   *
   * Most of these resources are recordings of a document or a slide deck, so
   * they are not 16:9, and YouTube pillarboxes every thumbnail it generates --
   * mqdefault, hqdefault, sddefault and maxresdefault alike. The bars are
   * pixels in the file, not something CSS put there, so nothing about how the
   * image is fitted will remove them. Measured across one page of the
   * library, 27 of 30 were barred, anywhere from 20% to 58% of the width, so
   * there is no single crop that works and no way to know without looking.
   *
   * Looking is cheap: three one-pixel rows off a 320-wide image, once, when
   * it loads. Scaling up to crop the bars away was the other option and it is
   * the wrong one here -- cropping a 58%-barred thumbnail to fill 16:9 throws
   * away three fifths of a page of text. Showing the page whole on the
   * format's own tint keeps it readable and looks deliberate.
   */
  const [contentAspect, setContentAspect] = useState<number | null>(null);
  const [corsRefused, setCorsRefused] = useState(false);

  /**
   * Whether the thumbnail can be read back off a canvas.
   *
   * Pixels are only readable if the image was fetched in CORS mode, so the
   * img carries crossOrigin -- but only for i.ytimg.com, which is checked to
   * send the header, and only until it doesn't. If the request is ever
   * refused the image fails to load outright, so onError drops the attribute
   * and lets it load normally; the crop is lost and the picture is not.
   *
   * The alternative was probing with a second Image. That is safe by
   * construction, but a CORS fetch is a separate cache entry from a plain
   * one, so every thumbnail on a thirty-card page would be pulled twice.
   */
  const canMeasure =
    !!thumbnailUrl && /^https:\/\/i\.ytimg\.com\//.test(thumbnailUrl) && !corsRefused;

  const measureBars = (img: HTMLImageElement) => {
    try {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) return;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const cx = canvas.getContext("2d");
      if (!cx) return;
      cx.drawImage(img, 0, 0);
      // Three rows rather than one, so a picture that happens to be dark
      // across its middle is not mistaken for a letterbox.
      const rows = [0.25, 0.5, 0.75].map(
        (f) => cx.getImageData(0, Math.floor(h * f), w, 1).data
      );
      const dark = (x: number) =>
        rows.every((d) => d[x * 4] < 26 && d[x * 4 + 1] < 26 && d[x * 4 + 2] < 26);
      let left = 0;
      while (left < w && dark(left)) left++;
      let right = 0;
      while (right < w && dark(w - 1 - right)) right++;
      const bars = (left + right) / w;
      // Under 8% is a dark edge, not a letterbox. Over 85% would mean the
      // whole frame read as black and there is nothing left to show.
      if (bars > 0.08 && bars < 0.85) {
        // Shaved by 1.5% so rounding leaves no sliver of bar behind.
        setContentAspect(((w - left - right) / h) * 0.985);
      }
    } catch {
      // Tainted canvas: leave the thumbnail exactly as it is.
    }
  };

  const date = published_at
    ? new Date(published_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <a
      href={`/resources/${id}`}
      className="group flex flex-col rounded-3xl overflow-hidden bg-white border border-border hover:-translate-y-1 hover:border-charcoal transition-all"
    >
      {/* Thumbnail. The tint is always the background, not only when there is
          no image: it is what sits either side of a letterboxed thumbnail
          once the bars are cropped off. */}
      <div
        className="relative w-full aspect-video overflow-hidden"
        style={{ backgroundColor: tone.tint }}
      >
        {thumbnailUrl ? (
          <div className="absolute inset-0 flex items-center justify-center">
            {/* One img, two shapes. Before it is measured it fills the frame
                as it always did; once bars are found this box narrows to the
                picture's real aspect and the img overflows it by exactly the
                width of the bars, which are then clipped. Swapping the
                element instead of restyling it would remount the img and fire
                onLoad again. */}
            <div
              className="relative h-full overflow-hidden"
              style={contentAspect ? { aspectRatio: String(contentAspect) } : { width: "100%" }}
            >
              <img
                src={thumbnailUrl}
                alt={title}
                crossOrigin={canMeasure ? "anonymous" : undefined}
                onLoad={(e) => {
                  if (canMeasure) measureBars(e.currentTarget);
                }}
                className={
                  contentAspect
                    ? "absolute left-1/2 top-0 h-full w-auto max-w-none -translate-x-1/2 group-hover:opacity-90 transition-opacity"
                    : "w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                }
                onError={(e) => {
                  // A refused CORS request fails the load. Drop the attribute
                  // and let it fetch normally rather than losing the picture.
                  if (canMeasure) {
                    setCorsRefused(true);
                    return;
                  }
                  (e.target as HTMLImageElement).style.display = 'none'
                }}
              />
            </div>
          </div>
        ) : (
          <div
            className={`w-full h-full flex items-center justify-center text-base font-bold uppercase tracking-[0.18em] ${tone.ink}`}
          >
            {format}
          </div>
        )}

        {/*
          Locked only for a teacher who cannot open it. This used to blur every
          paid thumbnail regardless of who was looking, so an All-Access member
          saw their own library behind frosted glass with a badge telling them
          to buy what they had already bought.

          Entitled members still get the badge — it says which tier the resource
          belongs to — but tucked in the corner rather than over the image.
        */}
        {!is_free &&
          (isPremium ? (
            <div className="absolute top-2 right-2 bg-charcoal/85 text-white px-2.5 py-1 rounded-full text-[10px] font-bold tracking-[0.08em]">
              ALL-ACCESS
            </div>
          ) : (
            <div
              className="absolute inset-0 backdrop-blur-sm flex items-center justify-center"
              style={{ backgroundColor: "rgba(255,255,255,0.55)" }}
            >
              <div className="bg-charcoal text-white px-4 py-2 rounded-full text-[12px] font-bold">
                ALL-ACCESS
              </div>
            </div>
          ))}

        {/*
          Last child on purpose. The locked overlay above is absolute inset-0,
          so anything declared before it ends up underneath and unclickable.
          A teacher without All-Access can still shelf a locked resource --
          it is a bookmark, not a key.
        */}
        <SaveButton youtubeId={youtube_id} title={title} />
      </div>

      {/* Content */}
      {/* min-h rather than a fixed h-32: the chips wrap, and a third one can
          take a second row on a narrow card. Fixed height clipped it. The
          card is a flex column and the grid stretches its items, so the row
          still lines up. */}
      <div className="p-4 flex flex-col flex-1 min-h-32">
        <h3 className="text-[15.5px] font-semibold text-charcoal mb-1 line-clamp-2">
          {title}
        </h3>

        <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-text-faint mb-2">
          {purpose}
        </p>

        <div className="flex gap-1 mt-auto flex-wrap">
          <span className={`text-[10.5px] font-semibold px-2 py-1 rounded-full ${tone.wash} ${tone.ink}`}>
            {format}
          </span>
          <span className="text-[10.5px] font-semibold px-2 py-1 rounded-full bg-wash-lavender text-lavender-ink">
            {grade_band}
          </span>
          <span className="text-[10.5px] font-semibold px-2 py-1 rounded-full bg-wash-teal text-teal-ink">
            {skill}
          </span>
        </div>
      </div>
    </a>
  );
}
