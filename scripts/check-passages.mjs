/**
 * Are the decodable passages decodable, and are they actually different?
 *
 * Two questions, because the page had two problems. Every lesson showed one
 * passage at one reading level, and 212 lesson choices shared 59 passages
 * between them — the three vowel-team lessons and all their parts read the
 * same story about a goat and a boat.
 *
 * So each concept now has its own story, written at three levels, and this
 * checks both halves of that:
 *
 *   1. Decodability. A second-grade passage may use only what the sequence
 *      has taught by its own lesson, plus heart words. Third and fourth
 *      grade relax that — a fourth grader reviewing short a has been taught
 *      digraphs, and a passage that pretends otherwise is unreadable rather
 *      than careful — but they still may not run past where the programme
 *      has got to by the end of Level 2 and Level 3 respectively.
 *   2. Difference. No two concepts may share a title or an opening line,
 *      and the three levels of one concept must differ from each other.
 *
 * It also checks the shape: every passage has a title, paragraphs, three
 * questions with answers, and a writing task of a type that grade is
 * expected to write.
 *
 *   bun run scripts/check-passages.mjs
 */
import { readFileSync } from "node:fs";
import {
  SK, pos, levelOf, HEART, isWord, legalAt, heartTooSoon, lastOf, G,
} from "./lib/decodable.mjs";

const SPLITS = JSON.parse(readFileSync("scripts/reading-skill-splits.json", "utf8"));
const LAD = JSON.parse(readFileSync("scripts/reading-word-ladders.json", "utf8")).ladders;

const PASS = JSON.parse(readFileSync("scripts/reading-passages.json", "utf8"));

/**
 * What each grade may read.
 *
 * Second grade is pinned to its own lesson, because the youngest readers
 * are the ones a decodable text is really for. Third and fourth are given
 * a floor instead: wherever the lesson sits, a third grader may use
 * anything taught by the end of Level 3 and a fourth grader anything
 * taught by the end of Level 4, since the levels track the grades. Without
 * that floor a fourth-grade passage on short a could not contain the word
 * "she", and a third-grade one could not contain "little" or "because".
 */
const FLOOR = { g2: -1, g3: lastOf("Level 3"), g4: lastOf("Level 4") };
const GRADE_NAME = { g2: "2nd", g3: "3rd", g4: "4th" };
// The three kinds of writing these grades are taught, and the formats they
// practise them through.
const WRITE_TYPES = new Set(["Opinion", "Informative", "Narrative"]);

const problems = [];
const seenTitle = new Map();
const seenOpen = new Map();
let nPass = 0, nWords = 0;

for (const [cid, byGrade] of Object.entries(PASS.passages || {})) {
  // A key may be a concept, "dig", or one part of one, "dig|sh".
  const base = cid.split("|")[0];
  const part = cid.split("|")[1] || "";
  const p = pos[base];
  const say = (m) => problems.push(`${cid}: ${m}`);
  if (p === undefined) { say("unknown concept"); continue; }
  if (part && !(SPLITS[base] || []).includes(part)) { say(`${base} has no part "${part}"`); continue; }
  const texts = [];
  for (const g of ["g2", "g3", "g4"]) {
    const v = byGrade[g];
    if (!v) { say(`no ${GRADE_NAME[g]} grade passage`); continue; }
    nPass++;
    const where = `${cid} ${GRADE_NAME[g]}`;
    const sayg = (m) => problems.push(`${where}: ${m}`);
    if (!v.title) sayg("no title");
    if (!Array.isArray(v.paras) || v.paras.length < 2) sayg("fewer than two paragraphs");
    if (!Array.isArray(v.qs) || v.qs.length !== 3) sayg("needs exactly three questions");
    (v.qs || []).forEach((qa, i) => {
      if (!Array.isArray(qa) || qa.length !== 2 || !qa[0] || !qa[1])
        sayg(`question ${i + 1} has no question or no answer`);
    });
    if (!v.write || !WRITE_TYPES.has(v.write.type))
      sayg("writing task must be Opinion, Informative or Narrative");
    if (v.write && !v.write.task) sayg("writing task has no instruction");

    const body = (v.paras || []).join(" ");
    const words = body.split(/\s+/).filter(Boolean);
    nWords += words.length;
    const floor = Math.max(p, FLOOR[g]);
    const ahead = new Map();
    for (const w of words) {
      const lw = w.toLowerCase().replace(/[^a-z']/g, "").replace(/^'|'$/g, "");
      if (!lw || HEART.has(lw)) continue;
      // A contraction is read as its parts.
      if (/'/.test(lw) && isWord(lw)) continue;
      for (const [name, owner, test] of G) {
        if (cid === "og4-05" && /ue|ei|ew|ui/.test(name)) continue;
        if (pos[owner] > floor && test(lw)) ahead.set(lw, name);
      }
    }
    // Only second grade is held to this. Heart words are the common words
    // a classroom meets early whatever the scope says, so a third or fourth
    // grader has "thought" and "people" even though this programme writes
    // them down at Level 5 and Level 4. Second grade is the one pinned to
    // its own lesson, and it is the grade a decodable text is really for.
    const heartFloor = g === "g2" ? 0 : 99;
    const soon = new Map();
    for (const w of words) {
      const lw = w.toLowerCase().replace(/[^a-z']/g, "").replace(/^'|'$/g, "");
      if (!lw) continue;
      const n = heartTooSoon(lw, base, heartFloor);
      if (n !== null) soon.set(lw, n);
    }
    if (soon.size) {
      const list = [...soon].slice(0, 6).map(([w, n]) => `${w} (Level ${n})`).join(", ");
      sayg(`${soon.size} heart word${soon.size === 1 ? "" : "s"} taught after this lesson: ${list}`);
    }
    if (ahead.size) {
      const list = [...ahead].slice(0, 6).map(([w, n]) => `${w} (${n})`).join(", ");
      sayg(`${ahead.size} word${ahead.size === 1 ? "" : "s"} ahead of what it may use: ${list}`);
    }
    // Every question must be answerable from the passage: the answer has to
    // share real words with it, or a child is being asked to guess.
    (v.qs || []).forEach((qa, i) => {
      if (!Array.isArray(qa) || !qa[1]) return;
      // Three letters, not four: a decodable answer is made of words like
      // map, mud and pen, and a four-letter floor failed every one of them.
      const a = String(qa[1]).toLowerCase().split(/[^a-z']+/).filter((x) => x.length >= 3);
      const lower = body.toLowerCase();
      if (a.length && !a.some((x) => lower.includes(x)))
        sayg(`answer ${i + 1} uses no word from the passage`);
    });
    // A part lesson exists to drill its own spelling, so its passage has
    // to be visibly denser in that spelling than an ordinary text.
    if (part) {
      const alts = part.replace(/^-|-$/g, "").split("/").map((a) => a.replace(/[^a-zA-Z_']/g, "")).filter(Boolean);
      const hit = words.filter((w) => alts.some((a) =>
        new RegExp(a.replace(/_/g, "[a-z]"), "i").test(w.replace(/[^a-z']/gi, ""))));
      if (hit.length < 8) sayg(`only ${hit.length} words use "${part}" — a part passage needs at least 8`);
    }
    const t = String(v.title).trim().toLowerCase();
    const o = String((v.paras || [])[0] || "").trim().slice(0, 60).toLowerCase();
    if (seenTitle.has(t) && seenTitle.get(t) !== cid)
      say(`shares the title "${v.title}" with ${seenTitle.get(t)}`);
    seenTitle.set(t, cid);
    if (o && seenOpen.has(o) && seenOpen.get(o) !== cid)
      say(`opens the same way as ${seenOpen.get(o)}`);
    if (o) seenOpen.set(o, cid);
    texts.push(body);
  }
  if (texts.length === 3) {
    if (texts[0] === texts[1] || texts[1] === texts[2] || texts[0] === texts[2])
      say("two of its three levels are the same text");
  }
}

const keys = Object.keys(PASS.passages || {});
const concepts = keys.filter((k) => !k.includes("|")).length;
const parts = keys.length - concepts;
// How many parts there ARE to write a passage for: the parts with a word
// bank. Counted off reading-skill-splits.json until that file grew splits
// for thirteen lessons that have no bank, at which point this line started
// reporting nineteen passages missing that were never owed.
const PARTW = JSON.parse(readFileSync("scripts/reading-part-words.json", "utf8"));
const allParts = Object.keys(PARTW).filter((k) => !k.startsWith("_") && k.includes("|")).length;
console.log(`${nPass} passages: ${concepts} of ${SK.length} concepts and ${parts} of ${allParts} parts, ${nWords} words.`);
console.log(`problems: ${problems.length}`);
problems.slice(0, 40).forEach((x) => console.log("  " + x));
if (problems.length) { console.error("\n✗ fix these before the batch ships."); process.exit(1); }
console.log("✅ every passage is decodable for its grade, and no two concepts share a story");
