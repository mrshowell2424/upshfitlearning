/**
 * Holds the multisyllabic bank to its four rules, word by word.
 *
 * scripts/check-generated.mjs already re-runs the builder and fails if the
 * committed file is not what it produces today. That catches drift and
 * nothing else: if the builder's own rules were wrong, both sides would
 * agree and both would be wrong. This checks the file against the rules
 * stated independently of how it was made, which is the part a re-run
 * cannot do.
 *
 *   bun run scripts/check-multisyllabic.mjs
 */
import { readFileSync } from "node:fs";
import { syllables, hits, placeOf, keysAndPatterns, saysTheSound, saysItsSound, demonstrates, finalYBase, suffixBase, SOUND_BLIND, TRI } from "./build-multisyllabic.mjs";
import { unsafeWord, unsafeRealWord } from "./lib/not-nonsense.mjs";

const BANK = JSON.parse(readFileSync("scripts/reading-multisyllabic.json", "utf8"));
const HEART = new Set(
  JSON.parse(readFileSync("scripts/reading-heart-words.json", "utf8")).words
    .map((w) => w.word.toLowerCase()),
);
const DICT = new Set(
  readFileSync("/usr/share/dict/words", "utf8").split("\n").filter((w) => /^[a-z]+$/.test(w)),
);
/** Three-letter runs this site's own writing uses. A made-up word uses no other. */
const readable = (w) => {
  for (let i = 0; i + 3 <= w.length; i++) if (!TRI.has(w.slice(i, i + 3))) return false;
  return true;
};

const problems = [];
const fail = (key, msg) => { if (problems.length < 40) problems.push(`${key}: ${msg}`); };

const KEYS = keysAndPatterns();
let real = 0;
let fake = 0;
let one = 0;
let sentences = 0;

for (const [key, list] of Object.entries(BANK.words)) {
  const patterns = KEYS.get(key);
  if (!patterns || !patterns.length) { fail(key, "no pattern recorded for this key"); continue; }
  const skill = key.split("|")[0];
  const place = Object.fromEntries(patterns.map((q) => [q, placeOf(`${skill}|${q}`, q)]));
  // Spelling the pattern is not the same as saying it. Long u is the one
  // skill where the two part company often enough to need its own rule, and
  // a list that drifts back to matching letters fails here: question,
  // vague, sideways and sewing all carry ue, ew or eu and none of them is
  // a long u word.
  // And the pronouncing dictionary, where it has an opinion. A lesson's own
  // ten words say which sound it means; a word that spells that sound and
  // says another one does not belong on the sheet. This is what keeps
  // already off the long e list, power off the long o list, garden off the
  // soft g list and only off the scribal o list.
  const carries = (w) =>
    saysTheSound(skill, w, patterns) &&
    // og3-06 is judged by its rule, not by what a spelling says: see
    // SOUND_BLIND, which the builder justifies against the lesson's own ten.
    (SOUND_BLIND.has(skill) || saysItsSound(skill, patterns, w)) &&
    // The structure rules too. Without this the guard read every word's
    // sounds and never asked whether it showed the rule its lesson teaches,
    // which is how a sheet about y changing to i filled up with into,
    // nothing and window and still passed.
    demonstrates(skill, w, patterns) &&
    patterns.some((q) => hits(q, w, place[q], `${skill}|${q}`));

  // 0. nothing here that cannot be printed in front of a class. The real
  // lists are judged on the whole word, the made-up list on any part of one:
  // a generator swapping interior consonants walks into words nobody chose,
  // and this bank shipped whoresome, accurape and turdulence as made-up
  // words, with sex in the x lesson's single-syllable list, until it was
  // asked. Nothing was asking.
  for (const f of ["real", "one"]) {
    for (const w of list[f] || []) if (unsafeRealWord(w)) fail(key, `${f} word "${w}" cannot be printed for a child`);
  }
  for (const w of list.fake || []) if (unsafeWord(w)) fail(key, `made-up word "${w}" cannot be printed for a child`);

  // 1. a word may not appear twice in one list, which is the whole point.
  const seen = new Set();
  for (const w of list.real.concat(list.fake)) {
    if (seen.has(w)) fail(key, `"${w}" is in this list twice`);
    seen.add(w);
  }

  // /usr/share/dict/words holds base words and few of their inflections: it
  // has city and carry and silly, and none of cities, carried or sillier.
  // Those are words all the same, and the y rule is what proves it, so a
  // final-y form is vouched for by the base it was built from.
  const SUF = ["ed", "ing", "est", "en", "es", "y"];
  const realWord = (w) => {
    if (DICT.has(w)) return true;
    const y = finalYBase(w);
    if (y && y.length >= 3 && DICT.has(y)) return true;
    // A base word with a vowel suffix on it is a word, whatever web2 holds:
    // it lists tall and steep and neither tallest nor steepest, the same
    // gap that hides cities behind city.
    return SUF.some((suf) => suffixBase(w, suf));
  };

  for (const w of list.real) {
    real++;
    if (syllables(w) < 2) fail(key, `"${w}" is one syllable`);
    if (!carries(w)) fail(key, `"${w}" does not carry ${patterns.join("/")}`);
    if (!w.includes("'") && !realWord(w)) fail(key, `"${w}" is not a word in the dictionary`);
  }
  for (const w of list.one || []) {
    one++;
    if (syllables(w) !== 1) fail(key, `"${w}" is in the single-syllable list with ${syllables(w)}`);
    if (!carries(w)) fail(key, `"${w}" does not carry ${patterns.join("/")}`);
    if (!realWord(w)) fail(key, `"${w}" is not a word in the dictionary`);
    if (HEART.has(w)) fail(key, `"${w}" is a heart word, taught as an exception`);
  }
  // Sentences for the partner read: long enough to be worth reading, and
  // carrying at least two of the pattern's own words.
  for (const q of list.sent || []) {
    sentences++;
    const n = q.split(/\s+/).length;
    if (n < 6 || n > 18) fail(key, `sentence of ${n} words: "${q.slice(0, 40)}…"`);
    const ms = new Set(list.real.map((w) => w.toLowerCase()));
    const hit = new Set((q.toLowerCase().match(/[a-z']{3,}/g) || []).filter((w) => ms.has(w)));
    if (hit.size < 2) fail(key, `sentence carries ${hit.size} pattern words: "${q.slice(0, 40)}…"`);
  }
  for (const w of list.fake) {
    fake++;
    if (syllables(w) < 2) fail(key, `made-up "${w}" is one syllable`);
    if (!carries(w)) fail(key, `made-up "${w}" does not carry ${patterns.join("/")}`);
    // A made-up word that turns out to be real is the worst case here: the
    // answer key prints M beside a word the child reads correctly as real.
    if (DICT.has(w)) fail(key, `made-up "${w}" is a real English word`);
    if (list.real.includes(w)) fail(key, `made-up "${w}" is also in the real list`);
    // A child must have to decode it to know. clazsroom and clitped can be
    // thrown out on sight, so they test nothing.
    if (!readable(w)) fail(key, `made-up "${w}" uses a letter run English never writes`);
  }
}

// A list with nothing in it prints a sheet with nothing on it, and every
// check above this line passes it: each one reads the words that are there,
// so zero words means zero complaints. A rule change in the builder emptied
// og4-07|con-/com- and shipped, green the whole way. Two lists are empty on
// purpose — I'll and we've are one syllable and have no two-syllable form —
// and they are named here so the exemption has to be argued, not inherited.
const EMPTY_OK = new Map([
  ["og3-10|'ll", "every -'ll contraction is one syllable"],
  ["og3-10|'ve", "every -'ve contraction is one syllable"],
]);
for (const [key, list] of Object.entries(BANK.words)) {
  const n = (list.real || []).length + (list.one || []).length;
  if (n === 0 && !EMPTY_OK.has(key)) fail(key, "list is empty — this sheet prints no words");
}
// And an exemption that stopped being true is a hole, so it has to go.
for (const [key, why] of EMPTY_OK) {
  const list = BANK.words[key];
  if (!list) { fail(key, `exempted as empty but the key is gone — drop it from EMPTY_OK`); continue; }
  const n = (list.real || []).length + (list.one || []).length;
  if (n > 0) fail(key, `exempted as empty (${why}) but holds ${n} words — drop it from EMPTY_OK`);
}

// Every list in the bank is now sound. The hole the checks above cannot see
// is the lesson that has no list at all.
//
// The builder's multisyllabic switch takes its words from the bank, and
// where the bank has nothing it falls through to real0 -- the lesson's own
// ten, which on a Level 3 page are single-syllable words. The page then
// prints them under a heading that says "Multisyllabic words with the same
// pattern", and nothing above complains, because the complaint would have
// to be about a key that is not there. Nine lessons shipped that way: Long
// a, Long e, Long i, Long o, Long u, All vowel teams, R-controlled er ir ur
// and the two contraction parts. A teacher who turned the switch on for
// Long i was handed night, light, high, pie, tie, my.
//
// So the check reads the skill list the way the page builds it -- a row of
// the sequence, plus one entry per part it splits into -- and asks of each
// whether anything multisyllabic exists to draw on. A skill the page can
// show is a skill the bank has to cover.
const MULTI = (() => {
  const src = readFileSync(
    "content-reading-materials/science-of-reading/lesson-builder.html",
    "utf8",
  );
  const i = src.indexOf("const MULTI = {");
  if (i < 0) throw new Error("lesson-builder.html no longer declares MULTI");
  let depth = 0;
  const open = src.indexOf("{", i);
  for (let k = open; k < src.length; k++) {
    if (src[k] === "{") depth++;
    else if (src[k] === "}" && --depth === 0)
      return new Function(`return ${src.slice(open, k + 1)}`)();
  }
  throw new Error("lesson-builder.html MULTI is unterminated");
})();

// The third source, and the one that made the first draft of this check
// wrong. A skill with an OG pack takes its multisyllabic words from the
// pack's second reading list, overwriting MULTI for that key:
//
//   if (OGD[id]) { const p = OGD[id].p;
//     MULTI[id] = [...new Set((p.read2 || []).concat((p.ttt && p.ttt[1]) || []))] }
//
// Eight lessons are covered that way and by nothing else. A check that
// reads only the bank and the MULTI literal calls all eight broken, which
// is how this one first ran: eight names that were never the bug, printed
// with the seven that were.
const OG_PACKS = (() => {
  const src = readFileSync("content-reading-materials/og-packs/og-pack-data.js", "utf8");
  const win = { OG_PACKS: {} };
  new Function("window", src)(win);
  return win.OG_PACKS;
})();
const fromPack = (id) => {
  const pack = OG_PACKS[String(id).replace(/^og/, "")];
  if (!pack) return [];
  return [...new Set((pack.read2 || []).concat((pack.ttt && pack.ttt[1]) || []))];
};

const SPLITS = JSON.parse(readFileSync("scripts/reading-skill-splits.json", "utf8"));
const SEQ = JSON.parse(readFileSync("scripts/reading-sequence.json", "utf8")).sequence;
const selectable = [];
for (const row of SEQ) {
  selectable.push(row.key);
  for (const part of SPLITS[row.key] || []) selectable.push(`${row.key}|${part}`);
}
// The count is the guard on the guard. A skill list read the wrong way would
// still pass every assertion below it, on an empty set or on one skill.
if (selectable.length < 200)
  fail("skills", `only ${selectable.length} lessons enumerated — the page offers 219`);
for (const sel of selectable) {
  const [id, subPat] = [sel.split("|")[0], sel.split("|")[1] || ""];
  const bank = BANK.words[sel] || (subPat ? null : BANK.words[id]) || { real: [] };
  const held = fromPack(id).length ? fromPack(id) : MULTI[id] || [];
  const n = (subPat ? [] : held).concat(bank.real || []).length;
  if (n === 0 && !EMPTY_OK.has(sel))
    fail(sel, "no multisyllabic words — the switch falls back to the one-syllable list");
}

const lists = Object.keys(BANK.words).length;
const thin = Object.entries(BANK.words).filter(([, l]) => l.real.length < 10).length;
console.log(`${lists} lists, ${real} multisyllabic, ${one} single-syllable and ${fake} made-up words, every one on its pattern.`);
console.log(`${sentences} partner-read sentences, each carrying two of its pattern\u2019s words.`);
console.log(`${EMPTY_OK.size} lists are empty on purpose, named and argued; every other list prints words.`);
console.log(`${selectable.length} lessons the builder can open, every one with multisyllabic words to switch to.`);
console.log(`${thin} lists hold fewer than ten real words — English has few two-syllable words on those patterns.`);
console.log(`\nproblems: ${problems.length}`);
if (problems.length) {
  problems.forEach((p) => console.error(`  ✗ ${p}`));
  process.exit(1);
}
console.log("✅ every word is real where it should be, made up where it should be, and on its pattern");
