import type { Metadata } from "next";

/**
 * A 'use client' page cannot export metadata, so the title and description
 * for /planner live here instead. Next merges a layout's metadata into the
 * page beneath it, and this layout renders its children untouched -- it
 * exists only so the page has a name of its own in a tab, a bookmark and a
 * pasted link.
 *
 * noindex stays: this page is one teacher's saved resources, and there is
 * nothing on it for a search engine even when signed out.
 */
export const metadata: Metadata = {
  title: "Your shelf",
  description:
    "Everything you have saved from the Upshift library, newest first.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
