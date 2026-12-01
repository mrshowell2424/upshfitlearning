import RESOURCE_COUNTS from "@/../scripts/reading-resources-counts.json";
import { ogCard, twitterCard } from "@/lib/constants/metadata";
import Link from "next/link";
import Image from "next/image";
import Header from "@/components/shared/Header";
import Footer from "@/components/shared/Footer";
import { SignInGate } from "@/components/shared/SignInGate";
import { MaterialsPass } from "@/components/shared/MaterialsPass";
import { SKILL_TOTAL } from "@/app/reading/lessons-data";
import { OG_CONCEPTS } from "@/app/reading/og-packs-data";
import ROPE from "@/../scripts/reading-rope.json";
import ARTICLE_INDEX from "@/../scripts/reading-articles-index.json";
import SIGHT_WORDS from "@/../scripts/reading-sight-words.json";
import SKILL_SPLITS from "@/../scripts/reading-skill-splits.json";
import THREADS from "@/../scripts/reading-threads.json";
import MORPH from "@/../scripts/reading-morphology.json";
import WRITING_SETS_DATA from "@/../scripts/reading-writing-passages.json";
import SPELLING from "@/../scripts/reading-spelling.json";
import WORD_LADDERS from "@/../scripts/reading-word-ladders.json";
import SEQUENCE from "@/../scripts/reading-sequence.json";
import HEARTWORDS from "@/../scripts/reading-heart-words.json";

/**
 * The way into the reading programme.
 *
 * Basic Reading and the OG packs are no longer in the top menu: they hang off
 * this page instead, so the toolbar names one reading destination rather than
 * three. Each is still a real page with its own URL — hidden from the menu,
 * not from the site.
 *
 * Each card carries a picture of what it opens. These are screenshots of the
 * real pages, taken by rendering them in a browser — a teacher deciding
 * between three links should be able to see a workbook page and a concept
 * pack rather than infer them from a sentence.
 *
 * The lesson builder is the canvas export, served through /api/materials like
 * the workbooks. It is a self-contained application — pick a skill, filter,
 * and print the lesson, workbook, key, spelling lists or games — so it opens
 * in its own tab rather than being rebuilt here.
 */
export const metadata = {
  title: "Science of Reading",
  description:
    "Build a lesson from any skill, open the Basic Reading workbooks, or review an OG concept pack.",
  openGraph: ogCard("/og/science-of-reading.png"),
  twitter: twitterCard("/og/science-of-reading.png"),
};

/**
 * Brand colours, straight from the Tailwind theme.
 *
 * The road maps had grown their own palette — a warm cream, a slate ink and
 * a brass eyebrow that appear nowhere else on the site. These are the tokens
 * in tailwind.config.ts, so the road maps now look like the rest of Upshift.
 *
 * Each accent is a pair: the brand hue for the 10px card edge, where it is a
 * block of colour, and a darker relative of it for the small bold text, where
 * the brand hue alone does not carry enough contrast against white.
 */
const INK = "#111111";
const MUTED = "#5A5A5A";
const RULE = "#E9E9E9";
const CORAL = "#EC9388";
const CORAL_TEXT = "#733A32";
const TEAL = "#89BECF";
const TEAL_TEXT = "#345561";
const BLUE = "#4C9AFF";
const BLUE_TEXT = "#2F6FD0";
const LAVENDER = "#B19FDB";
const LAVENDER_TEXT = "#4E4168";

const WEEK_DECK =
  "/api/materials/decks/" +
  encodeURIComponent("Workbook L1-B01 Long vowel words e i o.pptx");
const BUILDER = "/api/materials/science-of-reading/lesson-builder.html";
const RESOURCES = "/science-of-reading/resources";
// Both run on the article store, so they belong in this hub rather than in
// the top nav: a teacher reaches them from reading, not from the menu bar.
const FLUENCY = "/fluency";
const VOCABULARY = "/vocabulary";
// The two strand pages. Both are views of the article store rather than new
// text, which is why they live beside the resources rather than under them.
const THREADS_PAGE = "/science-of-reading/threads";
const SENTENCE_LAB_PAGE = "/sentence-lab";
const MORPHOLOGY_PAGE = "/morphology";
const WRITING_PAGE = "/writing";
const WRITING_SETS = Object.keys(WRITING_SETS_DATA).length;
const MORPH_WORDS = MORPH.morphemes.reduce((s, m) => s + m.words.length, 0);
const SPELL_PATTERNS = SPELLING.patterns.length;
const SPELL_WORDS = SPELLING.patterns.reduce(
  (n, p) => n + p.parts.reduce((m, q) => m + q.words.length, 0),
  0,
);
const LADDERS = WORD_LADDERS.ladders as Record<string, { words: string[] }>;
const LADDER_COUNT = Object.keys(LADDERS).length;
const LADDER_RUNGS = Object.values(LADDERS).reduce((n, l) => n + l.words.length - 1, 0);
const SEQ_LESSONS = (SEQUENCE as { sequence: unknown[] }).sequence.length;
/**
 * Counted at build time, not here.
 *
 * These three numbers used to be worked out by importing the passages and
 * the sentence lab in full -- 1.5 MB to show two figures on a card, parsed
 * on every cold start of the Cloudflare Worker. The arithmetic now happens
 * once in scripts/build-reading-index.mjs, which reproduces it paragraph by
 * paragraph so the numbers are identical.
 */
const PASSAGE_COUNT = ARTICLE_INDEX.counts.passages;
const PASSAGE_WORDS = ARTICLE_INDEX.counts.passageWords;
const HEART_COUNT = (HEARTWORDS as { words: unknown[] }).words.length;
// Counted from the data the page is generated from, so the blurb cannot
// drift away from what is actually on it.
const MYSTERY_COUNT = RESOURCE_COUNTS.mysteries;
const ARTICLE_COUNT = RESOURCE_COUNTS.articles;

/**
 * How many of each thing a strand can claim.
 *
 * Counted from the content rather than written into the rope file, so a
 * strand cannot say it has fifty articles when it has none.
 *
 * The two article counts are read off the generated index rather than worked
 * out here. This page used to import all 2.9 MB of articles to produce two
 * numbers, and on Cloudflare Workers that parse happened on every cold start
 * -- see the header of scripts/build-reading-index.mjs. The counts are now
 * computed once at build time, including which articles take a text feature
 * as their subject.
 */
const STRAND_COUNTS: Record<string, number> = {
  mysteries: MYSTERY_COUNT,
  threads: THREADS.threads.length,
  // Articles that actually yield a pair, not all 350 -- a count a teacher
  // can click through to and find empty is worse than no count.
  sentence: ARTICLE_INDEX.counts.sentencePairs,
  words: ARTICLE_INDEX.counts.vocabWords,
  feature: ARTICLE_INDEX.counts.featureArticles,
  splits: Object.keys(SKILL_SPLITS).length,
  packs: OG_CONCEPTS.length,
  sightLists: (SIGHT_WORDS.lists ?? []).length,
};

/**
 * The rope, as the way into the page.
 *
 * The hub used to be organised by artefact -- workbooks, resources, packs --
 * which is how the material was made rather than how a teacher thinks about
 * reading. A teacher could not look at it and answer "what do I have for
 * verbal reasoning", and the answer was 216 mysteries.
 *
 * Organised by strand, two things happen at once. Material that was already
 * here gets named in the words a teacher uses, so the mysteries stop being
 * invisible. And the two strands with nothing behind them -- background
 * knowledge and language structure -- show up as holes instead of staying
 * theoretical. A gap that is written down is a gap somebody can fill, so the
 * empty strands say so rather than being quietly left out.
 */
function Rope() {
  return (
    <section style={{ marginTop: 34 }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: LAVENDER_TEXT }}>
        THE EIGHT STRANDS
      </div>
      <h2 style={{ margin: "6px 0 0", fontSize: 27, fontWeight: 800, lineHeight: 1.15 }}>
        What we have for each part of reading
      </h2>
      <p style={{ margin: "8px 0 0", fontSize: 15, fontWeight: 500, color: MUTED, maxWidth: "66ch", lineHeight: 1.55 }}>
        {ROPE.intro}
      </p>

      {ROPE.halves.map((half) => (
        <div key={half.key} style={{ marginTop: 24 }}>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 12,
              flexWrap: "wrap",
              borderBottom: `3px solid ${RULE}`,
              paddingBottom: 8,
            }}
          >
            <h3 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: half.ink }}>
              {half.name}
            </h3>
            <span style={{ fontSize: 14, fontWeight: 500, color: MUTED }}>
              {half.becomes}
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 12,
              marginTop: 12,
            }}
          >
            {ROPE.strands
              .filter((st) => st.half === half.key)
              .map((st) => {
                const empty = st.have.length === 0;
                return (
                  <div
                    key={st.key}
                    style={{
                      background: "#FFFFFF",
                      border: `2px solid ${RULE}`,
                      borderLeft: `8px solid ${empty ? RULE : half.ink}`,
                      borderRadius: 14,
                      padding: "16px 18px",
                    }}
                  >
                    <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2 }}>
                      {st.name}
                    </div>
                    <p
                      style={{
                        fontSize: 14,
                        fontWeight: 500,
                        color: MUTED,
                        margin: "6px 0 10px",
                        lineHeight: 1.5,
                      }}
                    >
                      {st.what}
                    </p>

                    {st.have.map((h) => (
                      <Link
                        key={h.href}
                        href={h.href}
                        style={{
                          display: "block",
                          background: half.tint,
                          borderRadius: 10,
                          padding: "10px 12px",
                          marginBottom: 8,
                          textDecoration: "none",
                          color: INK,
                        }}
                      >
                        <div style={{ fontSize: 15, fontWeight: 800 }}>
                          {h.count && STRAND_COUNTS[h.count] !== undefined
                            ? `${h.label} · ${STRAND_COUNTS[h.count]}`
                            : h.label}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 500, color: MUTED, lineHeight: 1.45 }}>
                          {h.blurb}
                        </div>
                      </Link>
                    ))}

                    {st.gap && (
                      <p
                        style={{
                          fontSize: 13,
                          fontWeight: 500,
                          color: empty ? CORAL_TEXT : MUTED,
                          margin: 0,
                          lineHeight: 1.5,
                          fontStyle: empty ? "normal" : "italic",
                        }}
                      >
                        {empty ? <b>Nothing here yet. </b> : null}
                        {st.gap}
                      </p>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      ))}

      {/* Fluency sits between the halves rather than beside them, because that
          is where it sits in the rope: the two strands weaving. */}
      <Link
        href={ROPE.bridge.href}
        style={{
          display: "block",
          marginTop: 20,
          background: "#FFFFFF",
          border: `2px solid ${RULE}`,
          borderLeft: `8px solid ${TEAL}`,
          borderRadius: 14,
          padding: "16px 18px",
          textDecoration: "none",
          color: INK,
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: TEAL_TEXT }}>
          WHERE THE TWO HALVES MEET
        </div>
        <div style={{ fontSize: 19, fontWeight: 800, marginTop: 4 }}>
          {`${ROPE.bridge.name} · ${ARTICLE_COUNT * 2} passages`}
        </div>
        <p style={{ fontSize: 14, fontWeight: 500, color: MUTED, margin: "6px 0 0", lineHeight: 1.5, maxWidth: "70ch" }}>
          {ROPE.bridge.what}
        </p>
      </Link>

      <p style={{ fontSize: 12, fontWeight: 500, color: MUTED, margin: "14px 0 0" }}>
        {ROPE.source}
      </p>
    </section>
  );
}

function Hub() {
  return (
    <div style={{ color: INK, minHeight: "100vh", padding: "36px 20px 80px" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        <div style={{ borderBottom: `3px solid ${RULE}`, paddingBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.18em", color: CORAL_TEXT }}>
            INTERVENTION · STRUCTURED LITERACY
          </div>
          <h1 style={{ margin: "6px 0 0", fontSize: 40, fontWeight: 800, lineHeight: 1.08 }}>
            Science of Reading
          </h1>
          <p style={{ margin: "10px 0 0", fontSize: 17, fontWeight: 500, color: MUTED, maxWidth: "62ch", lineHeight: 1.55 }}>
            Your resources sorted by skill, from sounds to meaning.
          </p>
        </div>

        {/* The editable decks, above the builder: a teacher who wants the
            week on paper wants it before they want a tool to make one. The
            link is into /api/materials, so the download sits behind the same
            gate as the workbook it belongs to. */}
        <a
          href={WEEK_DECK}
          download
          style={{
            display: "block",
            marginTop: 26,
            background: "#FFFFFF",
            border: `3px solid ${RULE}`,
            borderLeft: `10px solid ${CORAL}`,
            borderRadius: 16,
            padding: "22px 26px",
            textDecoration: "none",
            color: INK,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: CORAL_TEXT }}>
            DOWNLOAD AND EDIT
          </div>
          <div style={{ fontSize: 25, fontWeight: 800, lineHeight: 1.15, marginTop: 6 }}>
            A week of reading, as editable slides
          </div>
          <p style={{ fontSize: 15, fontWeight: 500, color: MUTED, margin: "8px 0 0", lineHeight: 1.55, maxWidth: "70ch" }}>
            Twenty-two portrait slides for Long vowel words: e, i, o. Monday to Friday
            are clickable, each day has one thing you lead and one the class does on its
            own, and the scaffolds are in the back: parts of speech, types of sentences,
            punctuation, figurative language. Opens in PowerPoint, Keynote or Google
            Slides, and every word of it is editable.
          </p>
          <p style={{ fontSize: 13, fontWeight: 600, color: CORAL_TEXT, margin: "12px 0 0" }}>
            Download the PowerPoint
          </p>
          <p style={{ fontSize: 12, fontWeight: 500, color: MUTED, margin: "6px 0 0" }}>
            The decodable passage is UFLI Foundations lesson 66, reproduced with its own
            copyright line on the slide.
          </p>
        </a>

        {/* The builder first — it is the thing a teacher opens on a Monday. */}
        <a
          href={BUILDER}
          target="_blank"
          rel="noopener"
          style={{
            display: "block",
            marginTop: 26,
            background: "#FFFFFF",
            border: `3px solid ${RULE}`,
            borderLeft: `10px solid ${TEAL}`,
            borderRadius: 16,
            padding: "24px 26px",
            textDecoration: "none",
            color: INK,
          }}
        >
          {/* auto-fit rather than a breakpoint: the preview sits beside the
              words on a laptop and drops below them on a phone, with no media
              query to keep in step with the column width. */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: 22,
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: TEAL_TEXT }}>
                BUILD A LESSON
              </div>
              <div style={{ fontSize: 27, fontWeight: 800, lineHeight: 1.15, marginTop: 6 }}>
                Lesson builder
              </div>
              <p style={{ fontSize: 15, fontWeight: 500, color: MUTED, margin: "8px 0 0", lineHeight: 1.55 }}>
                Pick a skill and filter by grade, student, word length or lesson step. It writes
                the lesson for you — the rule, three differentiated word lists, and the steps with
                their timings — then prints the workbook, the key, spelling lists, spiral review,
                the five-lesson check or the word games.
              </p>
            </div>
            <Image
              src="/previews/lesson-builder.png"
              alt="The builder with Silent e chosen: filter rows, print buttons, the rule, and easier, on-level and harder word lists."
              width={1200}
              height={618}
              style={{
                width: "100%",
                height: "auto",
                borderRadius: 10,
                border: `2px solid ${RULE}`,
              }}
            />
          </div>
        </a>

        <Rope />

        <div style={{ marginTop: 34 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: CORAL_TEXT }}>
            THE MATERIALS THEMSELVES
          </div>
          <h2 style={{ margin: "6px 0 0", fontSize: 27, fontWeight: 800, lineHeight: 1.15 }}>
            Open one
          </h2>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 14,
            marginTop: 14,
          }}
        >
          {[
            {
              href: "/reading",
              eyebrow: "PRINT AND TEACH",
              title: "Basic Reading workbooks",
              accent: BLUE,
              accentText: BLUE_TEXT,
              blurb: `All ${SKILL_TOTAL} skills in the scope and sequence, in teaching order, each with its workbook and answer key.`,
              preview: "/previews/workbook.png",
              shape: [751, 1000] as const,
              // Opens on the rule itself, then the READ THE WORDS heading and
              // the word columns with their pattern labels. 29–31% cuts the
              // rule banner into a sliver that reads as a mistake, so this
              // clears it in one step and shows the whole sentence.
              focus: "27%",
              alt: "A workbook page: the rule for short i, three columns of words to read, silly words, and spaces for spelling and dictation.",
            },
            {
              href: RESOURCES,
              eyebrow: "READ AND RESPOND",
              title: "Reading resources",
              accent: CORAL,
              accentText: CORAL_TEXT,
              blurb: `${MYSTERY_COUNT} mysteries and ${ARTICLE_COUNT} science and social studies articles, each with questions, a written response and an AI prompt that carries the whole text.`,
              preview: "/previews/reading-resources.png",
              shape: [1200, 1130] as const,
              // Opens on the masthead and the first case, which is what the
              // page is: pick a text, read it, answer, write.
              focus: "0%",
              alt: "The reading resources page: tabs for mysteries and articles, a case picker, and a mystery with its question and suspects.",
            },
            {
              href: FLUENCY,
              eyebrow: "TIME A READ",
              title: "Fluency",
              accent: TEAL,
              accentText: TEAL_TEXT,
              blurb: `A one-minute read on any of the ${ARTICLE_COUNT * 2} passages, with words correct per minute, accuracy and how it sounded.`,
              preview: "/previews/fluency.png",
              shape: [1200, 1130] as const,
              // Opens on the timer and the two boxes, which is the whole tool.
              focus: "0%",
              alt: "The fluency page: a one-minute timer, boxes for words read and errors, and the words correct per minute it works out.",
            },
            {
              href: VOCABULARY,
              eyebrow: "TEACH A WORD",
              title: "Teach a Word",
              accent: LAVENDER,
              accentText: LAVENDER_TEXT,
              blurb: `Say it, use it, write it, in about ten minutes, on every word the ${ARTICLE_COUNT} articles already define.`,
              preview: "/previews/teach-a-word.png",
              shape: [1200, 1130] as const,
              // Opens on the word itself and the first phase of the script.
              focus: "0%",
              alt: "The Teach a Word page: one word with its meaning, then the three phases of the routine with the script filled in.",
            },
            {
              href: THREADS_PAGE,
              eyebrow: "BUILD THE BACKGROUND",
              title: "Knowledge Threads",
              accent: TEAL,
              accentText: TEAL_TEXT,
              blurb: `The same ${ARTICLE_COUNT} articles in ${THREADS.threads.length} topic threads running K through 6, so you can see what a class already met about water before they read about a glacier.`,
              preview: "/previews/threads.png",
              shape: [1200, 1130] as const,
              // Opens on the board of threads, which is the thing to look at:
              // a teacher reads the topics and the grade bars, not the prose.
              focus: "0%",
              alt: "The Knowledge Threads page: thirteen topic cards, each with a count and a bar per grade, and one thread opened underneath.",
            },
            {
              href: SENTENCE_LAB_PAGE,
              eyebrow: "BUILD A SENTENCE",
              title: "Sentence Lab",
              accent: BLUE,
              accentText: BLUE_TEXT,
              blurb: `Combine, expand, because/but/so — nine minutes on ${STRAND_COUNTS.sentence} of the articles, with the answer key taken from the article's own harder version.`,
              preview: "/previews/sentence-lab.png",
              shape: [1200, 1130] as const,
              // Opens on the three routines and their minutes, which is the
              // whole lesson before a single sentence is picked.
              focus: "0%",
              alt: "The Sentence Lab page: three routine cards with their timings, a grade picker, and a combining exercise with its numbered sentences.",
            },
            {
              href: MORPHOLOGY_PAGE,
              eyebrow: "TAKE A WORD APART",
              title: "Word Parts",
              accent: LAVENDER,
              accentText: LAVENDER_TEXT,
              blurb: `${MORPH_WORDS} words from the articles, grouped by the ${MORPH.morphemes.length} prefixes, suffixes and roots they share — each with the sentence your class first met it in.`,
              preview: "/previews/morphology.png",
              shape: [1200, 1130] as const,
              // Opens on the routine and the rows of parts, which is what a
              // teacher picks from before any single word.
              focus: "0%",
              alt: "The Word Parts page: a three-step routine, rows of prefix, suffix and root pills, and one part opened with its words and the article sentence each came from.",
            },
            {
              href: WRITING_PAGE,
              eyebrow: "ARGUE FROM A TEXT",
              title: "Opinion writing",
              accent: CORAL,
              accentText: CORAL_TEXT,
              blurb: `${WRITING_SETS} prompts, each with a passage written at the phonics pattern you are teaching — so the reading is not the obstacle and what you are marking is the thinking.`,
              preview: "/previews/writing.png",
              shape: [1200, 1130] as const,
              focus: "0%",
              alt: "The Opinion writing page: a question, the decodable passage it is argued from, and the eight-part frame with its sentence starters.",
            },
            {
              href: "/spelling",
              eyebrow: "WRITE THE PATTERN",
              title: "Dictation",
              accent: TEAL,
              accentText: TEAL_TEXT,
              blurb: `${SPELL_WORDS.toLocaleString()} words across ${SPELL_PATTERNS} patterns, read aloud instead of shown — and a check that tells a spelling slip apart from a lesson that has not landed.`,
              preview: "/previews/spelling.png",
              shape: [1200, 1130] as const,
              focus: "0%",
              alt: "The Dictation page: a word with its lesson letters underlined, a box to write it in, and feedback naming whether the error was on the pattern or elsewhere.",
            },
            {
              href: "/word-ladders",
              eyebrow: "TAKE THE WORD APART",
              title: "Word ladders",
              accent: LAVENDER,
              accentText: LAVENDER_TEXT,
              blurb: `${LADDER_COUNT} ladders and ${LADDER_RUNGS.toLocaleString()} rungs — one change at a time, every rung decodable at that lesson, and every clue checked to have exactly one answer.`,
              preview: "/previews/word-ladders.png",
              shape: [1200, 1130] as const,
              focus: "0%",
              alt: "The Word ladders page: a start word, a clue reading change the e to a, and a box to write the new word in.",
            },
            {
              href: "/review",
              eyebrow: "BEFORE TODAY'S LESSON",
              title: "Spiral review",
              accent: BLUE,
              accentText: BLUE_TEXT,
              blurb: `Three earlier lessons to go over first, chosen from the ${SEQ_LESSONS}-lesson sequence rather than left to the end of a long day — what today is built on, what was taught last, and what is going cold.`,
              preview: "/previews/review.png",
              shape: [1200, 1130] as const,
              focus: "0%",
              alt: "The Spiral review page: today's lesson at the top and three earlier lessons beneath it, each with the words to say out loud.",
            },
            {
              href: "/passages",
              eyebrow: "READ IT THE SAME DAY",
              title: "Decodable passages",
              accent: CORAL,
              accentText: CORAL_TEXT,
              blurb: `${PASSAGE_COUNT} stories and ${PASSAGE_WORDS.toLocaleString()} words — one per lesson at three grades, so a child who met the pattern this morning reads something this afternoon and gets it right.`,
              preview: "/previews/passages.png",
              shape: [1200, 1130] as const,
              focus: "0%",
              alt: "The Decodable passages page: a story, three comprehension questions with their answers, and a writing task.",
            },
            {
              href: "/heart-words",
              eyebrow: "ONLY THE ODD LETTERS",
              title: "Heart words",
              accent: LAVENDER,
              accentText: LAVENDER_TEXT,
              blurb: `${HEART_COUNT} words decoding will not give you — with a heart over the letters that are irregular and nothing over the letters that are not, which is the opposite of a flashcard.`,
              preview: "/previews/heart-words.png",
              shape: [1200, 1130] as const,
              focus: "0%",
              alt: "The Heart words page: the word said with a heart over the ai and the s and d left plain, and a line saying ai says /e/ as in bed.",
            },
            {
              href: "/og-packs",
              eyebrow: "REVIEW A CONCEPT",
              title: "OG concept packs",
              accent: LAVENDER,
              accentText: LAVENDER_TEXT,
              blurb: `${OG_CONCEPTS.length} packs, each taking one concept across the whole family of skills it covers.`,
              preview: "/previews/og-pack.png",
              shape: [774, 1000] as const,
              // The roadmap reads from its title down, so start at the top.
              focus: "0%",
              alt: "A concept pack roadmap for the digraphs sh, ch, th and wh: six numbered boxes from Warm up to Teach it, with a week plan.",
            },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              style={{
                display: "block",
                background: "#FFFFFF",
                border: `3px solid ${RULE}`,
                borderLeft: `10px solid ${card.accent}`,
                borderRadius: 16,
                padding: "20px 22px",
                textDecoration: "none",
                color: INK,
              }}
            >
              {/* A band off the top of the page rather than the whole sheet —
                  shrunk to fit, a printable page is unreadable and tells a
                  teacher nothing. Cropped, the masthead and first exercise
                  stay legible. */}
              {/* A ratio, not a fixed height. With object-fit the slice of the
                  page on show is windowHeight ÷ (cardWidth ÷ pageAspect), so a
                  fixed height means a narrow card reveals more of the page
                  than a wide one — on a phone that dragged the rule banner
                  back into frame. Tying height to width keeps that fraction
                  constant, and `focus` then means the same thing everywhere. */}
              <div
                style={{
                  position: "relative",
                  aspectRatio: "20 / 7",
                  overflow: "hidden",
                  borderRadius: 10,
                  border: `2px solid ${RULE}`,
                  marginBottom: 14,
                }}
              >
                {/* cover with a percentage rather than a pixel offset, so the
                    band stays put as the card changes width. */}
                <Image
                  src={card.preview}
                  alt={card.alt}
                  width={card.shape[0]}
                  height={card.shape[1]}
                  style={{
                    width: "100%",
                    height: "100%",
                    display: "block",
                    objectFit: "cover",
                    objectPosition: `center ${card.focus}`,
                  }}
                />
                {/* The page is taller than the window, so the crop lands
                    wherever it lands — often mid-sentence. Fading the last
                    stretch into the card makes that a deliberate edge rather
                    than a picture that looks badly cut. */}
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: "36%",
                    background: "linear-gradient(to bottom, rgba(255,255,255,0), #FFFFFF)",
                  }}
                />
              </div>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: card.accentText }}>
                {card.eyebrow}
              </div>
              <div style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.2, marginTop: 5 }}>
                {card.title}
              </div>
              <p style={{ fontSize: 14, fontWeight: 500, color: MUTED, margin: "7px 0 0", lineHeight: 1.5 }}>
                {card.blurb}
              </p>
            </Link>
          ))}
        </div>

        {/* The scope and sequence is the map behind the three cards above —
            a reference a teacher checks now and then, not a place they work,
            so it is a line rather than a fourth card.

            /preview, not the /edit link it was sent as: this page is open to
            every signed-in teacher, and an edit link hands the deck itself to
            anyone who already has edit rights on it. */}
        <a
          href="https://docs.google.com/presentation/d/1Pog54goUa9qgtQ4Y16vDKBPYM428Oi-Bv2ETLcuGdQc/preview"
          target="_blank"
          rel="noopener"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
            marginTop: 14,
            background: "#FFFFFF",
            border: `3px solid ${RULE}`,
            borderLeft: `10px solid ${CORAL}`,
            borderRadius: 16,
            padding: "16px 22px",
            textDecoration: "none",
            color: INK,
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: CORAL_TEXT }}>
              THE WHOLE MAP
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2, marginTop: 4 }}>
              Basic Reading scope and sequence
            </div>
            <p style={{ fontSize: 14, fontWeight: 500, color: MUTED, margin: "5px 0 0", lineHeight: 1.5 }}>
              Every skill in teaching order, by level — what comes before a skill and what it sets up.
            </p>
          </div>
          <span style={{ fontSize: 15, fontWeight: 700, color: CORAL_TEXT, whiteSpace: "nowrap" }}>
            Open ↗
          </span>
        </a>

        <div
          style={{
            marginTop: 40,
            paddingTop: 18,
            borderTop: `3px solid ${RULE}`,
            fontSize: 13,
            fontWeight: 500,
            color: MUTED,
          }}
        >
          The lesson builder and the scope and sequence open in a new tab.
        </div>
      </div>
    </div>
  );
}

export default function ScienceOfReadingPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main id="main" tabIndex={-1} className="flex-1">
        <SignInGate
          title="Science of Reading"
          blurb="Build a lesson from any skill, open the Basic Reading workbooks, or review an OG concept pack. Free — an account is all it takes."
        >
          {/* The builder is a link into /api/materials, so the pass has to be
              traded before it is clicked. */}
          <MaterialsPass />
          <Hub />
        </SignInGate>
      </main>
      <Footer />
    </div>
  );
}
