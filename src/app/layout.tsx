import type { Metadata } from "next";
import { Poppins, Source_Serif_4 } from "next/font/google";
import { AuthProvider } from "@/providers/AuthProvider";
import { WebAnalytics } from "@/components/shared/WebAnalytics";
import { siteUrl } from "@/lib/utils/site-origin";
import { TITLE_TEMPLATE, OG_DEFAULT, ogCard, twitterCard } from "@/lib/constants/metadata";
import "./globals.css";

// Two faces. Poppins is the brand, and it runs everything the teacher sees:
// headings, the wordmark, tabs, pills, labels, buttons, running text. Source
// Serif carries the lines a child actually reads -- passages, questions,
// tasks -- because a reading page should not be set in the same face as its
// own navigation, and a serif marks where the reading starts without a
// single extra pixel of chrome.
//
// Poppins is loaded from 300 up because the interface uses the light and
// medium weights that the display sizes never touch.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

const serif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

/**
 * Every page but eleven used to inherit this block unchanged, which meant a
 * teacher with the fluency tool, the sentence lab and three standards open
 * saw five tabs all reading "Upshift Learning Hub", every bookmark saved
 * under the same name, and -- the part that actually costs something -- a
 * link pasted into a staff email or a teacher group previewed as the site in
 * general rather than the thing being shared. Sharing a link is how this
 * site travels, so the link has to say what it opens.
 *
 * `template` appends the brand to whatever a page sets, so pages name only
 * themselves and nothing has to remember the suffix. `default` is the home
 * page's own title and the fallback for anything that somehow sets none.
 */
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Upshift Learning · Describe what you're teaching, get the lesson",
    template: TITLE_TEMPLATE,
  },
  description:
    "Lesson blueprints for every K-12 standard, plus reading, fluency, vocabulary and behavior tools built on what the research actually says.",
  openGraph: ogCard(OG_DEFAULT),
  twitter: twitterCard(OG_DEFAULT),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} ${serif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-white">
        {/* First stop on every page. The header carries a wordmark, a
            search box and fourteen links, so without this the first word
            of a lesson is seventeen presses of Tab away -- on every page,
            every time. It is off-screen until it is focused. */}
        <a href="#main" className="skip-link">
          Skip to the content
        </a>
        <AuthProvider>{children}</AuthProvider>
        <WebAnalytics />
      </body>
    </html>
  );
}
