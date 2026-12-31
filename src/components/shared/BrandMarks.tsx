/**
 * The brand kit's decorative marks, drawn once so every page quotes the same
 * shapes instead of inventing its own.
 *
 * The kit names three: the chevron field, the staircase and the four-colour
 * bar. All three are decoration, never content, so each one is aria-hidden and
 * none of them carries text. A screen reader that announced "four rising
 * blocks" would be reading out the wallpaper.
 *
 * Colour order is fixed everywhere: coral, rose, lavender, teal, top to bottom
 * or left to right, the same order as the logo. SOFT is the kit's soft set, the
 * chevron colours measured off the logo file rather than the full-strength
 * originals, which the kit keeps for small details only.
 */

/** Soft colours, in logo order. The kit's main set. */
export const SOFT = ['#EC9388', '#DE8FAD', '#B19FDB', '#89BECF'] as const;

/**
 * Four chevrons bleeding off an edge, as a background accent.
 *
 * The geometry is lifted from src/app/icon.svg rather than redrawn: each
 * chevron is two separate strokes, not one polyline, because where the arms
 * meet they double up and that overlap is what produces the darker patch at
 * every apex in the real artwork. A polyline with a round join renders the
 * apex flat and the mark stops looking like the logo.
 *
 * Positioning is the caller's job. The kit's rule is that these stay away from
 * text and from the logo, so a parent needs `relative` and `overflow-hidden`
 * and this wants to sit outside the readable column.
 */
export function ChevronField({
  className = '',
  opacity = 0.38,
}: {
  className?: string;
  opacity?: number;
}) {
  return (
    <svg
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
      className={`pointer-events-none select-none ${className}`}
    >
      <g fill="none" strokeWidth="58" strokeLinecap="round" opacity={opacity}>
        {SOFT.map((colour, i) => {
          const base = 173 + i * 85;
          return (
            <g key={colour} stroke={colour}>
              <path d={`M146 ${base} L256 ${base - 88}`} />
              <path d={`M256 ${base - 88} L366 ${base}`} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/**
 * The staircase: four blocks rising in colour order.
 *
 * The kit calls this the hero graphic for growth and parks it bottom-right.
 * Heights rise in equal steps so the rise reads as steady rather than as a
 * curve, and the blocks share a baseline because a staircase that floats is
 * just four rectangles.
 */
export function Staircase({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-end gap-1.5 ${className}`}
    >
      {SOFT.map((colour, i) => (
        <div
          key={colour}
          className="w-5 rounded-md md:w-7"
          style={{ height: 16 + i * 14, backgroundColor: colour }}
        />
      ))}
    </div>
  );
}

/**
 * The thin four-colour strip the kit puts under an eyebrow label.
 *
 * Rounded rather than square because every other edge on these pages is
 * rounded, and a hard-cornered bar three pixels tall reads as a rendering
 * artefact next to them.
 */
export function ColorBar({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex gap-1 ${className}`}>
      {SOFT.map((colour) => (
        <span
          key={colour}
          className="h-[3px] w-7 rounded-full"
          style={{ backgroundColor: colour }}
        />
      ))}
    </div>
  );
}

/**
 * The kit's highlighter band: a soft colour behind a word, like a real marker.
 *
 * The measurements are the kit's and they matter. The band is 60% of the text
 * height and sits from about the middle of the letters to just past the
 * baseline; drawn thin and low it reads as a strikethrough instead. 70%
 * strength keeps the charcoal crisp on top of it, which is why this takes a
 * soft colour and fades it rather than taking a pale tint at full strength.
 *
 * It is `inline-block` on purpose: an inline span whose child is absolutely
 * positioned loses the band at a line wrap, so a highlighted phrase should be
 * short enough to stay on one line.
 *
 * `strength` exists for the one case the kit does not cover: a band in a
 * colour borrowed from somewhere else. The Social Edge's signal yellow is
 * already pale enough to leave charcoal above 15:1, so fading it to 70% only
 * makes it look like a printing error, and that page passes 1.
 */
export function Highlight({
  children,
  colour = SOFT[2],
  strength = 0.7,
}: {
  children: React.ReactNode;
  colour?: string;
  strength?: number;
}) {
  return (
    <span className="relative inline-block">
      <span
        aria-hidden="true"
        className="absolute inset-x-[-0.12em] bottom-[-0.02em] h-[0.6em] rounded-[4px]"
        style={{ backgroundColor: colour, opacity: strength }}
      />
      <span className="relative">{children}</span>
    </span>
  );
}
