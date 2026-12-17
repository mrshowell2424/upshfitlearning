/**
 * Are the Read, Think & Draw sheets actually readable by the child holding them?
 *
 * The sheets are decodable texts, so the whole value is in the constraint:
 * a passage that reaches for a pattern the sequence has not taught yet is
 * not a decodable text, it is a guessing exercise. This asks the same
 * question check-passages.mjs asks, through the same engine in
 * lib/decodable.mjs, so the two can never drift apart.
 *
 *   1. Decodability. The one-syllable sheet is pinned to its own lesson.
 *      The multisyllabic sheet gets a floor at the end of its own level:
 *      a child working on two-syllable short-a words is somewhere in
 *      Level 1, not frozen on the day short a was introduced.
 *   2. The practice words appear in the passage. A word strip the story
 *      never uses is decoration.
 *   3. The drawing exists, has six steps, its subject is decodable, and the
 *      passage actually names it.
 *   4. No two sheets share a title or an opening line.
 *
 *   bun run scripts/check-read-think-draw.mjs
 */
import { readFileSync } from "node:fs";
import { pos, legalAt, levelOf, HEART, isWord, G, lastOf } from "./lib/decodable.mjs";
import { panels, SUBJECT_NAMES } from "./lib/rtd-draw.mjs";

const C = JSON.parse(readFileSync("scripts/reading-read-think-draw.json", "utf8"));
const problems = [];
const bad = (id, kind, msg) => problems.push(`${id} ${kind}: ${msg}`);

const words = (s) => String(s).split(/\s+/)
  .map((w) => w.toLowerCase().replace(/[^a-z']/g, "").replace(/^'|'$/g, ""))
  .filter(Boolean);

const seenTitle = new Map(), seenOpen = new Map();
let sheets = 0, totalWords = 0;

for (const [id, both] of Object.entries(C.lessons)) {
  if (pos[id] === undefined) { problems.push(`${id}: not a lesson in the sequence`); continue; }
  for (const kind of ["one", "multi"]) {
    const d = both[kind];
    if (!d) { bad(id, kind, "missing"); continue; }
    sheets++;

    for (const f of ["title", "subject", "words", "passage", "questions"])
      if (!d[f] || (Array.isArray(d[f]) && !d[f].length)) bad(id, kind, `no ${f}`);
    if (!d.title) continue;

    // 1. decodable, at the right reach
    // The multisyllabic sheet reaches one level past its own. A child applying
    // short a across two syllables is not frozen on the day short a arrived,
    // and the repo's own multisyllabic bank already assumes this: the bank for
    // the Level 1 digraph lesson is "something, nothing, rather", all of which
    // need the -ng taught at the top of Level 2.
    const lv = levelOf[id] || 9;
    const floor = kind === "multi" ? Math.max(lastOf(`Level ${lv + 1}`), lastOf(`Level ${lv}`)) : -1;
    const reach = Math.max(pos[id], floor);
    const text = [d.title, ...(d.passage || []), ...(d.questions || []), ...(d.words || [])].join(" ");
    for (const w of words(text)) {
      if (HEART.has(w)) continue;
      if (/'/.test(w) && isWord(w)) continue;
      // No "is this a real word" gate here. check-passages.mjs does not have
      // one either, and for good reason: /usr/share/dict/words is a small BSD
      // list with no "box" and no "mom", two words the existing passage bank
      // uses 135 and 275 times. A gate that fails those fails the wrong thing.
      if (!legalAt(w, reach, id)) {
        const why = G.filter(([, owner, t]) => pos[owner] > reach && t(w)).map(([n]) => n);
        bad(id, kind, `"${w}" needs ${why.join(", ") || "a later lesson"}`);
      }
    }

    // 2. the strip and the story agree
    const inText = new Set(words((d.passage || []).join(" ")));
    for (const w of d.words || []) {
      const lw = String(w).toLowerCase().replace(/[^a-z']/g, "");
      if (!inText.has(lw)) bad(id, kind, `practice word "${w}" never appears in the passage`);
    }
    if ((d.words || []).length !== 4) bad(id, kind, `${(d.words || []).length} practice words, want 4`);
    if ((d.passage || []).length !== 3) bad(id, kind, `${(d.passage || []).length} lines, want 3`);
    if ((d.questions || []).length !== 2) bad(id, kind, `${(d.questions || []).length} questions, want 2`);

    // 3. the drawing
    if (!SUBJECT_NAMES.includes(d.subject)) bad(id, kind, `no drawing for "${d.subject}"`);
    else {
      try {
        if (panels(d.subject).length !== 6) bad(id, kind, `"${d.subject}" is not six steps`);
      } catch (e) { bad(id, kind, `"${d.subject}" will not draw: ${e.message}`); }
      if (!legalAt(d.subject, reach, id)) bad(id, kind, `subject "${d.subject}" is not decodable here`);
      // The thing the child draws has to be what the sheet is ABOUT, not a
      // noun that happens to appear in it. Naming it somewhere in the passage
      // is too low a bar: "A man set a can and a pot on the grass" passed it
      // while both questions asked about the can, so a child could answer the
      // whole sheet correctly without once noticing the pot they are then told
      // to draw. Requiring it in the title or in a question is what makes the
      // drawing a comprehension check instead of a second, unrelated task.
      //
      // Whole word, with a plural allowed, NOT a substring. "carpet" contains
      // "car" and "thirty" contains "hat"; under a substring test a sheet about
      // a carpet counted as a sheet about a car, which is how one got through.
      const names = (t) => new RegExp(`\\b${d.subject}(s|es)?\\b`, "i").test(t || "");
      if (!names(d.title) && !(d.questions || []).some(names))
        bad(id, kind, `draws "${d.subject}", which neither the title nor a question names`);
      if (!(d.passage || []).some(names))
        bad(id, kind, `draws "${d.subject}", which the passage never names`);
    }
    // A comprehension question has to need the passage to answer it. These two
    // shapes do not, and both got in by accident: when the rule above started
    // demanding the drawn thing by name, a yes/no question was the easy way to
    // get any noun into a question, and 33 of 57 rewrites came out that way --
    // "Did we inspect the jet?" against a passage opening "We had to inspect
    // the jet". The answer is yes without reading a word. An either/or carries
    // the answer in the question itself.
    for (const [n, q] of (d.questions || []).entries()) {
      if (/^(did|do|does|is|are|was|were|can|could|will|would|ought|have|has|should)\b/i.test(q))
        bad(id, kind, `Q${n + 1} is answerable without reading: "${q}"`);
      if (/,\s*(?:the|a|an)?\s*\w+\s+or\s+/i.test(q))
        bad(id, kind, `Q${n + 1} carries its own answer: "${q}"`);
    }

    // 4. no two sheets are the same sheet
    const t = d.title.toLowerCase(), o = (d.passage || [])[0]?.toLowerCase();
    if (seenTitle.has(t)) bad(id, kind, `shares its title with ${seenTitle.get(t)}`);
    else seenTitle.set(t, `${id} ${kind}`);
    if (o && seenOpen.has(o)) bad(id, kind, `shares its opening line with ${seenOpen.get(o)}`);
    else if (o) seenOpen.set(o, `${id} ${kind}`);

    totalWords += words((d.passage || []).join(" ")).length;
  }
}

console.log(`${sheets} sheets across ${Object.keys(C.lessons).length} lessons, ${totalWords} words of passage.`);
console.log(`problems: ${problems.length}`);
for (const p of problems.slice(0, 60)) console.log("  ✗ " + p);
if (problems.length > 60) console.log(`  ... and ${problems.length - 60} more`);
if (!problems.length) console.log("✅ every sheet is decodable where it sits, and no two are alike");
process.exit(problems.length ? 1 : 0);
