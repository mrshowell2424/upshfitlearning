/**
 * The sounds in a word. Vendored, from the CMU pronouncing dictionary.
 *
 * WHY THIS EXISTS. The phonemic awareness drill is spoken: a teacher says
 * "take /s/ off 'stop'" and a child answers out loud. Generating those items
 * from spelling alone does not work, and not in a way that is obvious until
 * you read the output. Letters say that "she" without /s/ is "he", that
 * "bone" with /n/ for /b/ is "none", that "find" without /d/ is "fin", that
 * "love" and "move" rhyme and that "season" is "sea" plus "son". Every one of
 * those is wrong out loud, and a teacher reading them off a card has to mark
 * a right answer wrong.
 *
 * Spelling rules can get most of the way there -- the generator still uses
 * them to pick candidates, because they are cheap -- but only the sounds can
 * settle it. So each candidate is proved against this: take the first phoneme
 * off the word and what is left has to BE the phonemes of the answer, exactly.
 *
 * ONLY THE WORDS THIS REPO USES are kept, the same as vowel-length.json, so
 * the vendored file stays small and the build needs no 3.6 MB download.
 * Re-run with the dictionary path when new words are added:
 *
 *   bun run scripts/build-pa-sounds.mjs <path-to-cmudict.dict>
 *
 * The dictionary is public domain, from https://github.com/cmusphinx/cmudict
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CONCEPTS } from "./lib/continuum-pools.mjs";

const dictPath = process.argv[2];
if (!dictPath) {
  console.error("usage: bun run scripts/build-pa-sounds.mjs <path-to-cmudict.dict>");
  console.error("  get it from https://github.com/cmusphinx/cmudict (public domain)");
  process.exit(1);
}

const SEQ = JSON.parse(readFileSync("scripts/reading-sequence.json", "utf8")).sequence;
const PASS = JSON.parse(readFileSync("scripts/reading-passages.json", "utf8")).passages;
const HEART = JSON.parse(readFileSync("scripts/reading-heart-words.json", "utf8")).words;
const MULTI = JSON.parse(readFileSync("scripts/reading-multisyllabic.json", "utf8")).words;

/**
 * Every word any part of this repo might put in front of a child.
 *
 * Seeded with the words already on file, and that is not laziness. The word
 * bank now asks this dictionary whether a word says its lesson's sound, so
 * the bank's contents depend on this file and this file's contents depend
 * on the bank. Rebuilding one then the other walks in a circle forever: a
 * word the bank drops is dropped from here, which leaves the bank unable
 * to judge it, which lets it back in, which puts it back here.
 *
 * Only growing settles it. A word that has ever been wanted stays, the set
 * reaches the whole vocabulary of the content and stops, and both files
 * come out the same twice running. The cost is a few hundred entries for
 * words the bank no longer prints, in a file of six thousand.
 */
const want = new Set();
try {
  const had = JSON.parse(readFileSync("scripts/lib/pa-sounds.json", "utf8"));
  for (const w of Object.keys(had.words || {})) want.add(w);
  for (const w of Object.keys(had.readings || {})) want.add(w);
} catch { /* first run, or the file is gone: start from the sources alone */ }
const add = (w) => {
  const x = String(w).toLowerCase();
  if (/^[a-z]+$/.test(x) && x.length >= 2) want.add(x);
};
for (const l of SEQ) (l.words || []).forEach(add);
for (const k of Object.keys(PASS)) {
  for (const g of ["g2", "g3", "g4"]) {
    const t = PASS[k] && PASS[k][g];
    if (!t) continue;
    for (const para of t.paras || []) {
      for (const w of String(para).match(/[A-Za-z']+/g) || []) add(w.replace(/'/g, ""));
    }
  }
}
for (const c of CONCEPTS) (c.real || []).forEach(add);
for (const h of HEART) add(h.word);
// Both of the bank's lists, not just the long words. The single-syllable
// list is printed in front of a class too, and the word bank now asks the
// dictionary whether each word says its lesson's sound -- a word with no
// entry gets no answer, and is kept on letters alone.
for (const k of Object.keys(MULTI)) {
  (MULTI[k].real || []).forEach(add);
  (MULTI[k].one || []).forEach(add);
}

/*
 * One pronunciation per word, and only where the dictionary gives one.
 *
 * A word with two readings is left out entirely rather than picked between.
 * "live", "read", "bow" and "wind" are each two words wearing one spelling,
 * and a drill that assumes either one is wrong half the time it is used.
 */
const seen = new Map();
const twice = new Set();
/**
 * Every reading of every wanted word, kept beside the single-reading map.
 *
 * The drill needs one pronunciation and no guessing, which is why a word
 * with two is dropped from `words` above. The word bank asks a narrower
 * question -- what does this one spelling say -- and for that a second
 * reading is usually no obstacle at all: paragraph is P AE R AH G R AE F
 * or P EH R AH G R AE F, and the g is G either way. A thousand words were
 * being thrown away over a vowel somewhere else in the word.
 *
 * So both are written. A caller that needs certainty about one spelling
 * reads every reading here and answers only where they agree.
 */
const all = new Map();
for (const line of readFileSync(dictPath, "utf8").split("\n")) {
  const m = line.match(/^([a-z']+)(\(\d+\))?\s+(.+)$/);
  if (!m) continue;
  const word = m[1].replace(/'/g, "");
  if (!want.has(word)) continue;
  // The (2) and (3) forms are alternative pronunciations of the same word.
  const phones = m[3].trim().split(/\s+/).map((x) => x.replace(/\d/g, "")).join(" ");
  all.set(word, (all.get(word) || []).concat(phones));
  if (m[2]) { twice.add(word); continue; }
  // Stress digits off: this asks what the sounds are, not which is stressed.
  seen.set(word, phones);
}
for (const w of twice) seen.delete(w);

const words = {};
for (const w of [...seen.keys()].sort()) words[w] = seen.get(w);
const readings = {};
for (const w of [...all.keys()].sort()) readings[w] = all.get(w);

writeFileSync(
  "scripts/lib/pa-sounds.json",
  JSON.stringify({
    _note:
      "The phonemes of every word this repo uses, from the CMU pronouncing dictionary (public domain), with stress marks removed. Words the dictionary lists more than one pronunciation for are left out, because a drill cannot assume which one a child means: live, read, bow and wind are each two words sharing a spelling. Used to prove every phonemic awareness item is true out loud rather than only on paper. Generated by scripts/build-pa-sounds.mjs; do not hand-edit.",
    source: "https://github.com/cmusphinx/cmudict",
    words,
    readings,
  }, null, 1) + "\n",
);

console.log(`${Object.keys(words).length} words of ${want.size} wanted, ${Object.keys(readings).length} with every reading kept`);
console.log(`  ${twice.size} left out for having more than one pronunciation`);
