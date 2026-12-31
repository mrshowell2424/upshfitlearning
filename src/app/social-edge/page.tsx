import Header from "@/components/shared/Header";
import Footer from "@/components/shared/Footer";
import { SignInGate } from "@/components/shared/SignInGate";
import { MaterialsPass } from "@/components/shared/MaterialsPass";

/**
 * The Social Edge — the way into the SEL magazine.
 *
 * This is the only material on the site a STUDENT reads rather than a
 * teacher, and that one fact decides everything about this page.
 *
 * The magazine keeps its own look. It is signal yellow, hot pink and teal on
 * black, which is the visual language of a magazine and deliberately not the
 * language of this site's chrome; seed-reading-materials.ts is told to leave
 * its palette alone for that reason. So this page does NOT try to preview it
 * or imitate it. It is a quiet teacher-facing door in the site's own voice —
 * white, Poppins, the 880 column from /behavior, which is where teachers
 * arrive from — and the magazine's colour is kept to the one button that
 * opens it, so the jump from this page to that one reads as deliberate
 * rather than as two sites bolted together.
 *
 * It opens in a new tab because it is a self-contained export served out of
 * /api/materials, not a route of this app: it has its own nav across seven
 * sections, and a teacher projecting it should not lose this page behind it.
 */
export const metadata = {
  title: "The Social Edge",
  description:
    "A student-facing SEL magazine: 22 articles on friendship, conflict, body language and communication, with two quizzes, a glossary and a goal tracker.",
};

const MAGAZINE = "/api/materials/social-edge/the-social-edge.html";

const BRAND = {
  ink: "#111111",
  mid: "#444444",
  soft: "#5A5A5A",
  line: "#E9E9E9",
};
const SANS = "Poppins, system-ui, sans-serif";

/**
 * The magazine's own accent, used here only on the thing that opens it.
 *
 * Copied from its --yellow, not matched by eye: the button is the one place
 * this page and the magazine touch, and a near-miss yellow would read as a
 * mistake rather than as a quotation.
 */
const SIGNAL = "#FFE135";

/**
 * The five themes, in the magazine's order.
 *
 * These are its own section headings rather than a summary written for this
 * page, so a teacher scanning for "we are working on apologies this week"
 * finds the same words here and inside.
 */
const THEMES: [string, string][] = [
  ["First impressions & body language", "What people read before a word is said"],
  ["Friendship & connection", "What separates a contact from a friend"],
  ["Conflict & emotional regulation", "Staying calm when someone is pushing every button"],
  ["Communication skills", "Listening, feedback, compliments, saying no"],
  ["Empathy & perspective-taking", "Reading the room, and what gratitude changes"],
];

/** What a teacher gets, counted off the file rather than estimated. */
const INSIDE: [string, string][] = [
  ["22 articles", "Short enough to read in one sitting, across the five themes"],
  ["2 quizzes", "What kind of friend you are, and what kind of communicator"],
  ["Did You Know", "Research notes a student can actually use"],
  ["Glossary", "The vocabulary the articles rely on, defined plainly"],
  ["My Goals", "A place for a student to name what they are working on"],
  ["For Teachers", "The themes mapped out, with the articles under each"],
];

function Magazine() {
  return (
    <div style={{ maxWidth: 880, margin: "0 auto", padding: "28px 20px 56px", fontFamily: SANS }}>
      <div
        style={{
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: "2px",
          color: BRAND.soft,
          margin: "0 0 10px",
        }}
      >
        VOLUME 1 · ISSUE 1
      </div>
      <h1
        style={{
          fontFamily: SANS,
          fontSize: 34,
          fontWeight: 800,
          letterSpacing: "-0.6px",
          lineHeight: 1.15,
          margin: "0 0 12px",
          color: BRAND.ink,
        }}
      >
        The Social Edge
      </h1>
      <p style={{ fontSize: 17, lineHeight: 1.65, color: BRAND.mid, margin: "0 0 10px", maxWidth: "62ch" }}>
        A magazine written for students, not about them. It takes the things SEL
        usually states as a rule — be a good listener, apologise properly, read
        the room — and explains how they actually work, in the voice of
        something a student would pick up on their own.
      </p>
      <p style={{ fontSize: 15, lineHeight: 1.65, color: BRAND.soft, margin: "0 0 24px", maxWidth: "62ch" }}>
        Project it, assign one article, or hand a class the whole issue. Every
        section stands on its own, so nothing has to be read in order.
      </p>

      <a
        href={MAGAZINE}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: "inline-block",
          background: SIGNAL,
          color: BRAND.ink,
          fontFamily: SANS,
          fontSize: 16,
          fontWeight: 800,
          letterSpacing: "-0.2px",
          padding: "13px 22px",
          borderRadius: 10,
          textDecoration: "none",
          border: `2px solid ${BRAND.ink}`,
        }}
      >
        Open the magazine →
      </a>
      <div style={{ fontSize: 13, fontWeight: 500, color: BRAND.soft, margin: "10px 0 0" }}>
        Opens in a new tab.
      </div>

      <section style={{ borderTop: `1px solid ${BRAND.line}`, margin: "32px 0 0", paddingTop: 24 }}>
        <h2
          style={{
            fontFamily: SANS,
            fontSize: 21,
            fontWeight: 800,
            letterSpacing: "-0.4px",
            margin: "0 0 14px",
            lineHeight: 1.2,
            color: BRAND.ink,
          }}
        >
          Five themes
        </h2>
        <ul style={{ margin: 0, padding: 0, listStyle: "none", maxWidth: "70ch" }}>
          {THEMES.map(([name, note], i) => (
            <li key={name} style={{ margin: "0 0 12px", fontSize: 15.5, lineHeight: 1.6 }}>
              <span style={{ color: BRAND.soft, fontWeight: 800, marginRight: 8 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <b style={{ color: BRAND.ink }}>{name}</b>
              <span style={{ color: BRAND.soft }}>{` — ${note}`}</span>
            </li>
          ))}
        </ul>
      </section>

      <section style={{ borderTop: `1px solid ${BRAND.line}`, margin: "28px 0 0", paddingTop: 24 }}>
        <h2
          style={{
            fontFamily: SANS,
            fontSize: 21,
            fontWeight: 800,
            letterSpacing: "-0.4px",
            margin: "0 0 14px",
            lineHeight: 1.2,
            color: BRAND.ink,
          }}
        >
          What is inside
        </h2>
        <ul style={{ margin: 0, padding: 0, listStyle: "none", maxWidth: "70ch" }}>
          {INSIDE.map(([name, note]) => (
            <li key={name} style={{ margin: "0 0 10px", fontSize: 15.5, lineHeight: 1.6 }}>
              <b style={{ color: BRAND.ink }}>{name}</b>
              <span style={{ color: BRAND.soft }}>{` — ${note}`}</span>
            </li>
          ))}
        </ul>
      </section>

      <p
        style={{
          fontSize: 13.5,
          color: BRAND.soft,
          lineHeight: 1.65,
          borderTop: `1px solid ${BRAND.line}`,
          paddingTop: 16,
          margin: "28px 0 0",
          maxWidth: "70ch",
        }}
      >
        The magazine sends nothing anywhere — no accounts, no tracking, no
        storage of any kind — so a class can use it without a thing being
        collected. The flip side is worth knowing before you assign it: what a
        student types into a quiz or into My Goals lives in the open tab only
        and is gone when the page reloads, so anything you want kept should be
        written down or screenshotted first. This is a teaching resource for
        social skills, not a screener: where a student&rsquo;s difficulty with
        peers is persistent or distressing, it belongs with your student
        support team rather than on a reading list.
      </p>
    </div>
  );
}

export default function SocialEdgePage() {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main id="main" tabIndex={-1} className="flex-1">
        <SignInGate
          title="The Social Edge"
          blurb="A student-facing SEL magazine: friendship, conflict, body language and communication. Free — an account is all it takes."
        >
          {/* The magazine is a link into /api/materials, so the pass has to be
              traded before the button is clicked. */}
          <MaterialsPass />
          <Magazine />
        </SignInGate>
      </main>
      <Footer />
    </div>
  );
}
