"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import PreviewTierToggle from "./PreviewTierToggle";
import UserMenu from "./UserMenu";
import { useAuth } from "@/providers/AuthProvider";

const navItems = [
  { label: "Home", href: "/" },
  { label: "Resources", href: "/resources" },
  { label: "Standard match", href: "/match" },
  { label: "Science of Reading", href: "/science-of-reading" },
  { label: "Math", href: "/math" },
  // Design Thinking lives under PBL rather than beside it: a design challenge
  // is a project, and a teacher looking for project work should not have to
  // know which of two tabs we filed it under. /design-thinking still works.
  { label: "PBL", href: "/pbl" },
  { label: "Behavior", href: "/behavior" },
  { label: "Courses", href: "/courses" },
  { label: "Teacher's Lounge", href: "/lounge" },
  // "What We Offer" is deliberately not here. The full nav only appears at
  // 1280px and ten items already filled it exactly; an eleventh pushed the
  // sign-in cluster past the viewport, which gave every page a horizontal
  // scrollbar and left the centred content looking shoved to one side. It
  // is in the footer, on the home page and linked from About.
  { label: "About", href: "/about" },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isLoading } = useAuth();

  /**
   * Never leave the panel hanging open over the new page.
   *
   * This was an effect that called setMenuOpen(false) whenever the path
   * changed, which is React's documented anti-pattern for adjusting state
   * on a change: the new page renders once with the menu still open, the
   * effect runs, and it renders again. On a slow phone that first frame is
   * visible as the old menu flashing over the new page.
   *
   * Adjusting during render instead is the pattern React recommends for
   * exactly this. React throws the half-finished render away and redoes it
   * before touching the DOM, so the open menu never reaches the screen.
   */
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  const getActiveNav = () => {
    if (pathname === "/") return "Home";
    if (pathname.startsWith("/resources")) return "Resources";
    if (pathname.startsWith("/match")) return "Standard match";
    if (pathname.startsWith("/courses")) return "Courses";
    if (pathname.startsWith("/lounge")) return "Teacher's Lounge";
    return null;
  };

  const activeNav = getActiveNav();

  return (
    <header className="sticky top-0 z-50 h-[72px] bg-white/95 backdrop-blur-[10px] border-b border-hairline flex items-center px-5 lg:px-8 gap-4 lg:gap-9">
      {/* Logo */}
      <div
        className="flex items-center gap-2 cursor-pointer flex-shrink-0"
        onClick={() => router.push("/")}
      >
        {/* Four chevrons pointing up, evenly stacked on a shared center line */}
        <svg
          width="32"
          height="32"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Upshift Learning"
        >
          <g
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M7 10L16 5L25 10" stroke="#EC9388" />
            <path d="M7 16L16 11L25 16" stroke="#DE8FAD" />
            <path d="M7 22L16 17L25 22" stroke="#B19FDB" />
            <path d="M7 28L16 23L25 28" stroke="#89BECF" />
          </g>
        </svg>
        <div className="flex flex-col gap-0.5">
          <div className="text-[16px] font-bold leading-tight text-charcoal">
            UPSHIFT
          </div>
          <div className="text-[13px] font-normal text-charcoal leading-tight">
            Learning
          </div>
        </div>
      </div>

      {/* Nav -- wide screens only; everything narrower gets the panel below.
          The breakpoint is 1280 rather than Tailwind's lg, because lg is
          1024 and this nav is 841px wide on its own: between those two
          numbers the bar simply ran off the side of the window and every
          page on the site got a horizontal scrollbar. A flex child will not
          shrink below its content, so nothing was going to absorb it.

          The measurements below are what let it still fit at 1280 in
          Poppins. Set in Inter at 11.5px with 0.1em of tracking the row
          came to 869px; the same row in Poppins came to 1041px, 190px more
          than there is space for, and every label with two words in it --
          STANDARD MATCH, SCIENCE OF READING, TEACHER'S LOUNGE -- broke onto
          a second and third line inside its own button.

          Most of that is tracking rather than size. 0.1em is a lot to add
          to uppercase, and it was the right amount for Inter, whose caps
          are narrow and tightly spaced. Poppins is a geometric face with
          generous sidebearings and needs far less help, so the tracking
          comes down to 0.06em and the padding to 10px, which is the real
          fix; 11.5px to 10.5px is the small remainder. Whitespace is
          pinned to nowrap so that if a label is ever added that does not
          fit, it shows up as the row running wide here rather than as one
          button quietly going two lines deep on the live site. */}
      <nav className="hidden min-[1280px]:flex flex-1 items-center h-full gap-0">
        {navItems.map((item) => (
          <button
            key={item.label}
            onClick={() => router.push(item.href)}
            className="h-full px-[10px] text-[10.5px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap relative transition-colors"
            style={{
              color: activeNav === item.label ? "#111111" : "#6A6A6A",
            }}
          >
            {item.label}
            {activeNav === item.label && (
              <div
                className="absolute bottom-0 left-[6px] right-[6px] h-[3px] bg-coral rounded-t-[3px]"
                style={{ backgroundColor: "var(--color-coral)" }}
              />
            )}
          </button>
        ))}
      </nav>

      {/* Right */}
      <div className="flex items-center gap-2 min-[1280px]:gap-3 flex-shrink-0 ml-auto min-[1280px]:ml-0">
        {/* Preview tier switch (dev/staging only). It is 261px wide, which
            is more than the bar has spare at 1280, so it comes in later and
            lives in the menu panel until then. In production it renders
            nothing at all. */}
        <div className="hidden min-[1560px]:block">
          <PreviewTierToggle />
        </div>

        {/* Signed out: sign in + get started. Signed in: the account menu. */}
        {isLoading ? (
          <span
            className="w-24 h-9 rounded-lg bg-gray-100 animate-pulse"
            aria-hidden="true"
          />
        ) : user ? (
          <UserMenu />
        ) : (
          <>
            <a
              href="/auth/signin"
              className="hidden sm:inline-flex items-center min-h-[44px] px-4 text-sm font-semibold text-charcoal hover:text-text-muted transition-colors"
            >
              Sign in
            </a>
            <a
              href="/auth/signup"
              className="inline-flex items-center min-h-[44px] px-4 text-sm font-semibold text-white rounded-lg transition-colors"
              style={{
                backgroundColor: "var(--color-coral-ink)",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--color-coral-ink-press)")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "var(--color-coral-ink)")}
            >
              Get started
            </a>
          </>
        )}

        {/* Menu toggle — phone and tablet only */}
        <button
          type="button"
          onClick={() => setMenuOpen(open => !open)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          className="min-[1280px]:hidden inline-flex items-center justify-center w-11 h-11 -mr-2 rounded-lg text-charcoal hover:bg-gray-050 transition-colors"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            {menuOpen ? (
              <>
                <path d="M6 6l12 12" />
                <path d="M18 6L6 18" />
              </>
            ) : (
              <>
                <path d="M3 6h18" />
                <path d="M3 12h18" />
                <path d="M3 18h18" />
              </>
            )}
          </svg>
        </button>

      </div>

      {/* Mobile nav panel */}
      {menuOpen && (
        <div
          id="mobile-nav"
          className="min-[1280px]:hidden absolute top-[72px] left-0 right-0 bg-white border-b border-hairline shadow-lg max-h-[calc(100vh-72px)] overflow-y-auto"
        >
          <nav className="flex flex-col py-2">
            {navItems.map(item => (
              <button
                key={item.label}
                onClick={() => router.push(item.href)}
                className="flex items-center min-h-[52px] px-5 text-left text-[15px] font-semibold border-l-[3px] transition-colors hover:bg-gray-050"
                style={{
                  color: activeNav === item.label ? "#111111" : "#6A6A6A",
                  borderLeftColor:
                    activeNav === item.label ? "var(--color-coral)" : "transparent",
                }}
              >
                {item.label}
              </button>
            ))}

            <div className="min-[1560px]:hidden flex items-center px-5 py-3 border-t border-hairline mt-2">
              <PreviewTierToggle />
            </div>

            {/*
              The account menu holds this on a wide screen, but that menu is
              hidden on a phone, so without this line the shelf is unreachable
              on the device a teacher is most likely holding in a classroom.
            */}
            {!isLoading && user && (
              <a
                href="/planner"
                className="flex items-center min-h-[52px] px-5 text-[15px] font-semibold text-charcoal border-t border-hairline hover:bg-gray-050 transition-colors"
              >
                Your shelf
              </a>
            )}

            {!isLoading && !user && (
              <a
                href="/auth/signin"
                className="sm:hidden flex items-center min-h-[52px] px-5 text-[15px] font-semibold text-charcoal hover:bg-gray-050 transition-colors"
              >
                Sign in
              </a>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
