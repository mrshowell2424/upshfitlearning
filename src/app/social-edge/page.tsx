import Header from "@/components/shared/Header";
import Footer from "@/components/shared/Footer";
import { SignInGate } from "@/components/shared/SignInGate";
import { MaterialsPass } from "@/components/shared/MaterialsPass";
import { ChevronField, ColorBar, Highlight } from "@/components/shared/BrandMarks";

/**
 * The Social Edge — the way into the SEL magazine.
 *
 * This is the only material on the site a STUDENT reads rather than a
 * teacher, and that one fact decides everything about this page.
 *
 * The magazine keeps its own look. It is signal yellow, hot pink and teal on
 * black, which is the visual language of a magazine and deliberately not the
 * language of this site's chrome; seed-reading-materials.ts is told to leave
 * its palette alone for that reason. So this page does not reproduce the
 * cover. It is a door in the site's own voice -- Poppins, charcoal, the kit's
 * washes -- and it quotes the magazine in exactly two places: the yellow band
 * behind "Edge", which is how the cover sets that word, and the button that
 * opens it. Two quotations read as deliberate. A third would read as a second
 * site bolted onto this one.
 *
 * Both yellows are #FFE135 copied from the file's --yellow rather than matched
 * by eye, because a near-miss would look like a mistake instead of a quote.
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

/** The magazine's own --yellow. Used only on the band and the button. */
const SIGNAL = "#FFE135";

/** The four brand tones in logo order, as this page needs them. */
const TONES = [
  { wash: "bg-wash-coral", ink: "text-coral-ink", soft: "#EC9388" },
  { wash: "bg-wash-pink", ink: "text-pink-ink", soft: "#DE8FAD" },
  { wash: "bg-wash-lavender", ink: "text-lavender-ink", soft: "#B19FDB" },
  { wash: "bg-wash-teal", ink: "text-teal-ink", soft: "#89BECF" },
] as const;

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
    <div className="max-w-5xl mx-auto px-5 md:px-8 py-10 md:py-14">
      {/*
        The cover card. Stacked the way the magazine stacks its own wordmark,
        with the yellow landing on the same word.
      */}
      <section className="relative overflow-hidden rounded-[28px] border border-white bg-[linear-gradient(135deg,#FCF1F0_0%,#FBF0F4_30%,#F5F2FA_64%,#F0F6F9_100%)] p-7 md:p-12">
        <ChevronField className="hidden md:block absolute -right-12 -bottom-20 w-[340px] h-[340px]" opacity={0.3} />

        <div className="relative max-w-xl">
          <div className="inline-flex items-center rounded-full bg-white/75 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-charcoal">
            Volume 1 · Issue 1
          </div>
          <ColorBar className="mt-3 mb-6" />

          <h1 className="text-[44px] md:text-[64px] font-extrabold leading-[0.95] tracking-tight text-charcoal">
            The
            <br />
            Social
            <br />
            <Highlight colour={SIGNAL} strength={1}>Edge</Highlight>
          </h1>

          <p className="mt-6 text-base md:text-lg leading-relaxed text-text-body">
            A magazine written for students, not about them. It takes the things
            SEL usually states as a rule, like be a good listener, apologise
            properly, read the room, and explains how they actually work, in the
            voice of something a student would pick up on their own.
          </p>

          <a
            href={MAGAZINE}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-7 inline-flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-charcoal px-6 text-base font-bold text-charcoal transition-transform hover:-translate-y-0.5"
            style={{ backgroundColor: SIGNAL }}
          >
            Open the magazine
            <span aria-hidden="true">→</span>
          </a>
          <p className="mt-2.5 text-[13px] font-medium text-text-muted">Opens in a new tab.</p>
        </div>
      </section>

      <p className="mt-8 max-w-2xl text-base leading-relaxed text-text-body">
        Project it, assign one article, or hand a class the whole issue. Every
        section stands on its own, so nothing has to be read in order.
      </p>

      {/* Five themes, one tone each, running in logo order. */}
      <section className="mt-12">
        <p className="text-xs font-bold uppercase tracking-wider text-coral-ink mb-3">Inside the issue</p>
        <h2 className="text-2xl md:text-3xl font-bold text-charcoal mb-6">Five themes</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {THEMES.map(([name, note], i) => {
            const tone = TONES[i % TONES.length];
            return (
              <div
                key={name}
                className={`${tone.wash} rounded-3xl border border-white p-6 ${
                  i === THEMES.length - 1 ? "sm:col-span-2" : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 text-sm font-bold text-charcoal"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="text-[17px] font-bold leading-snug text-charcoal">{name}</h3>
                <p className={`mt-1.5 text-sm leading-relaxed ${tone.ink}`}>{note}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* What is inside: six white cards, each flagged with its tone. */}
      <section className="mt-12">
        <h2 className="text-2xl md:text-3xl font-bold text-charcoal mb-6">What is inside</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {INSIDE.map(([name, note], i) => {
            const tone = TONES[i % TONES.length];
            return (
              <div
                key={name}
                className="rounded-3xl border border-hairline bg-white p-5"
              >
                <span
                  aria-hidden="true"
                  className="mb-3 block h-1.5 w-9 rounded-full"
                  style={{ backgroundColor: tone.soft }}
                />
                <h3 className="text-[15px] font-bold text-charcoal">{name}</h3>
                <p className="mt-1 text-sm leading-relaxed text-text-body">{note}</p>
              </div>
            );
          })}
        </div>
      </section>

      <p className="mt-12 max-w-3xl rounded-3xl bg-gray-050 p-6 text-[13.5px] leading-relaxed text-text-muted">
        The magazine sends nothing anywhere, with no accounts, no tracking and
        no storage of any kind, so a class can use it without a thing being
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
