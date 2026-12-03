/**
 * The multisyllabic word bank, one list per skill and per part.
 *
 * The lesson builder shipped ten multisyllabic words per skill and every
 * activity drew from those ten: the ten words a day, real-or-made-up, the
 * maze, both spelling tests, the word games. Ten words cannot fill six
 * activities without repeating, which is why a child met sandbox twice on
 * the same page. Nothing could be fixed downstream -- the only fix was
 * more words.
 *
 * They are mined rather than invented. Every word here already appears in
 * something this site hands a child: the articles, the mysteries, the
 * passages, the decodables, the spelling banks. That is the whole point --
 * a word that survived being written into a reading passage for this age
 * group is a word a teacher can put on a list without reading it twice.
 * A generated word would need exactly that check doing again by hand.
 *
 * Each word is then held to four rules, and scripts/check-multisyllabic.mjs
 * re-derives all of it and fails if the committed file has drifted:
 *   1. two syllables or more, counted the way a teacher counts them
 *   2. carries its skill's pattern, matched the way the page matches it
 *   3. is a real English word, per /usr/share/dict/words
 *   4. does not carry a longer sibling pattern -- an i_e lesson must not
 *      hand out a_e words
 *
 *   bun run scripts/build-multisyllabic.mjs
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { unsafeWord, unsafeRealWord } from "./lib/not-nonsense.mjs";
import { soundOfLoose as soundOf, boxesOfWord, readingsOf } from "./lib/word-sounds.mjs";
import { splitWord, syllableType } from "./lib/syllable-split.mjs";
import { knownGrapheme } from "./lib/grapheme-sounds.mjs";

const read = (f) => JSON.parse(readFileSync(`scripts/${f}`, "utf8"));
const SPLITS = read("reading-skill-splits.json");
const SEQ = read("reading-sequence.json").sequence;
const SPELL = read("reading-spelling.json").patterns;
/**
 * The words taught as exceptions, kept off every pattern list.
 *
 * one, are and have all have a vowel, a consonant and a silent e, and all
 * three are on the silent-e page precisely because the rule does not hold
 * for them. Ranking by how common a word is pulls them straight to the top
 * of a single-syllable list, where they teach the opposite of the lesson.
 */
const HEART = new Set(read("reading-heart-words.json").words.map((w) => w.word.toLowerCase()));
const PARTW = read("reading-part-words.json");

/**
 * How many words each list aims for.
 *
 * The lesson spends forty-five when every activity has its own: ten on the
 * reading page, ten more on the tracker, five for real-or-made-up and ten
 * for each of the two spelling tests. The word-game packet spends about
 * seventy across its chests, and draws against its own tally rather than
 * the lesson's -- a game is practice of the lesson, so repeating the
 * lesson's words there is right, and only the chests repeating each other
 * is wrong.
 *
 * Eighty is where that stops and the words are still worth printing. At a
 * hundred and twenty the silent-e list had reached diagnoses, conflate and
 * undermine, which are on the pattern and no use to the class reading it.
 * The rarer patterns cannot reach eighty and say so rather than padding.
 */
const TARGET = 80;

/** How many made-up words each list aims for. */
const FAKES = 8;

/* ---------------------------------------------------------------- corpus */

/**
 * Every word this site has already put in front of a child.
 *
 * Read out of the content files rather than a dictionary, so the bank
 * inherits their vetting. Counting how often each one appears doubles as a
 * usefulness ranking: a word the passages use twenty times is a word this
 * age group meets, and a word used once is probably a one-off.
 */
function corpus() {
  const freq = new Map();
  const grade = new Map();
  const sentences = [];
  /**
   * The grade each word was met at, as low as it goes.
   *
   * Ranking on how often a word appears is not enough on its own. The
   * articles run to grade 12 and the mysteries to grade 12, so the commonest
   * multisyllabic words in the content include appellate, preamble and
   * aggregate -- real, on pattern, and no use whatever to a class reading
   * two-syllable words. Walking the files with the nearest enclosing grade
   * in hand gives each word the youngest reader this site has shown it to,
   * and that is what decides whether it belongs on a list.
   */
  const walk = (node, g) => {
    if (node == null) return;
    if (typeof node === "string") {
      // Whole sentences, for the partner read. Written by a person for this
      // age group, which is the part a generated sentence cannot be.
      if (node.length > 20 && node.length < 2000 && /[.!?]/.test(node)) {
        for (const q of node.split(/(?<=[.!?])\s+/)) {
          const w = q.trim();
          const n = w.split(/\s+/).length;
          if (n >= 6 && n <= 18 && /^[A-Z]/.test(w) && /[.!?]$/.test(w) &&
              !/[<>{}\[\]|_=]/.test(w) && (w.match(/"/g) || []).length % 2 === 0) {
            sentences.push([w, g]);
          }
        }
      }
      for (const m of node.match(/[A-Za-z][A-Za-z\u2019']{2,}/g) || []) {
        const w = m.toLowerCase().replace(/\u2019/g, "'");
        if (!/^[a-z]+('[a-z]+)?$/.test(w)) continue;
        freq.set(w, (freq.get(w) || 0) + 1);
        if (g != null && (!grade.has(w) || grade.get(w) > g)) grade.set(w, g);
      }
      return;
    }
    if (Array.isArray(node)) { for (const x of node) walk(x, g); return; }
    if (typeof node === "object") {
      let here = g;
      for (const k of ["grade", "level", "gradeBand"]) {
        const v = node[k];
        if (typeof v === "number" && v >= 0 && v <= 12) { here = v; break; }
      }
      for (const [k, v] of Object.entries(node)) {
        if (k === "grade" || k === "level") continue;
        // _note and _about are the editorial notes at the top of these
        // files: who generated it, why a rule is the way it is. They are
        // documentation, never anything a child reads. Writing one sentence
        // into reading-read-think's _note put "capstone" into the bank, and
        // the HARVEST list cannot catch that because read-think is lesson
        // content and genuinely belongs in the corpus. The prose inside it
        // does not.
        if (k.startsWith("_")) continue;
        walk(v, here);
      }
    }
  };
  // Content only. Two kinds of file are skipped: this script's own output,
  // because feeding the bank its own made-up words means the second run
  // throws them out as words the site uses and the file never settles; and
  // the generated counts files, which are numbers with a note at the top
  // and are not anything a child reads. Adding reading-hub-counts.json
  // changed the word bank, which is how the second rule was found.
  const SKIP = new Set([
    "reading-multisyllabic.json",
    // Spare words for one lesson, and the answer to the question this guard
    // asks is no: children have NOT met these on this site. That is the
    // whole reason the file exists. Harvesting them would put babies and
    // happiest into the corpus every other list is mined from, and claim a
    // familiarity the content cannot back. og3-06 reads the file directly.
    "reading-spare-words.json",
    "reading-hub-counts.json",
    "reading-resources-counts.json",
    // Project planning, for a teacher. Driving questions, student products
    // and the text of 355 standards -- "proportional", "rhetoric",
    // "rational exponents". Adding these two files put 64 words into the
    // bank a child practises from, which is how I found out this walks every
    // JSON in scripts/ rather than a named list.
    "pbl-projects.json",
    "pbl-standards.json",
    // Instructions to a teacher, not text a child reads. Its prose was
    // seeding a bank meant to hold words children have met, and editing a
    // writing task was quietly rewriting the word lists.
    "reading-writing-types.json",
    "math-prerequisites.json",
    "math-practice.json",
    // Maths cases are a teacher's situations and arguments -- crate charges,
    // base rates, lines of best fit. Reasonable prose, and none of it words a
    // child has met in a phonics lesson, so it has no business seeding the
    // bank those lessons draw from.
    "math-cases.json",
    // The slim indexes are the articles and the mysteries with their text
    // removed. The full files are already harvested a few lines above, so
    // reading these as well would count the same titles twice.
    "reading-articles-index.json",
    "reading-mysteries-index.json",
    // Both of these are MADE-UP words by design -- the timed probe's silly
    // words and the continuum review's nonsense words. Harvesting them would
    // teach the real-word bank that vop and dake are words children have met,
    // and the next sheet built from the bank would hand one to a child as a
    // real word. The pools they come from are hand-authored and checked; this
    // bank is not where they belong.
    "reading-benchmark.json",
    "continuum-review.json",
    // Built FROM the bank, so harvesting it back in would feed the bank its
    // own words broken into syllables -- "ti", "ger", "num", "ber".
    "reading-syllable-splits.json",
    // The daily practice holds made-up words by design, and harvesting it
    // would teach the bank that vass and zoss are words a child has met. It is
    // also built FROM this bank by way of the sequence, so reading it back in
    // makes the bank depend on itself: the syllable splits drifted on every
    // run until this was added, each rebuild changing the input to the next.
    "reading-daily-practice.json",
    // Thirty words a day, half of them made up on purpose.
    "continuum-daily.json",
  ]);
  // What the bank is actually built from.
  //
  // SKIP above is a deny-list, and every entry on it was added after the
  // fact: hub-counts changed the bank, the writing tasks were rewriting the
  // word lists, the PBL files put 64 words in. Each comment there records a
  // thing that had already shipped. A deny-list cannot do better than that,
  // because a file nobody thought about is harvested by default.
  //
  // So this is the other half, and it fails the other way. A new JSON in
  // scripts/ is on neither list, and the build stops until someone says
  // which it is. The question is always the same: has a child met these
  // words? Lesson content yes, planning data and teacher prose no.
  const HARVEST = new Set([
    "reading-ai-writing-coach.json", "reading-article-coach.json",
    "reading-article-plan.json", "reading-articles.json",
    "reading-extra-words.json", "reading-fluency-play.json",
    "reading-fluency.json", "reading-heart-words.json",
    "reading-morphology.json", "reading-mysteries.json",
    "reading-mystery-coach.json", "reading-mystery-debate-coach.json",
    "reading-mystery-plan.json", "reading-part-words.json",
    "reading-passages.json", "reading-phoneme-intro.json",
    "reading-prerequisites.json", "reading-read-think.json",
    "reading-rope.json", "reading-sentence-lab.json",
    "reading-sequence.json", "reading-sight-words.json",
    "reading-skill-splits.json", "reading-sound-mapping.json",
    "reading-spelling.json", "reading-third-sentences.json",
    "reading-threads.json", "reading-vocabulary-routine.json",
    "reading-what-says.json", "reading-word-ladders.json",
    "reading-word-sort.json", "reading-writing-passages.json",
  ]);
  const files = readdirSync("scripts").filter((f) => f.endsWith(".json") && !SKIP.has(f));
  const strangers = files.filter((f) => !HARVEST.has(f));
  const vanished = [...HARVEST].filter((f) => !existsSync(`scripts/${f}`));
  if (strangers.length || vanished.length) {
    console.error("\u2717 scripts/build-multisyllabic.mjs does not know what to do with a file.\n");
    for (const f of strangers) {
      console.error(`   NEW:  scripts/${f}`);
      console.error("         Would be harvested into the multisyllabic bank, which is the");
      console.error("         word list children practise from. Have they met these words?");
      console.error("         Lesson content a child reads  ->  add it to HARVEST.");
      console.error("         Planning data or teacher prose ->  add it to SKIP, with why.\n");
    }
    for (const f of vanished)
      console.error(`   GONE: scripts/${f} is in HARVEST but not on disk. Remove it.\n`);
    console.error("Nothing was written.");
    process.exit(1);
  }
  const dirs = ["scripts/articles", "scripts/mysteries"].filter((d) => existsSync(d));
  for (const d of dirs) for (const f of readdirSync(d)) if (f.endsWith(".json")) files.push(`../${d.split("/")[1]}/${f}`);
  for (const f of files) {
    try { walk(JSON.parse(readFileSync(`scripts/${f}`, "utf8")), null); } catch { /* not JSON we can walk */ }
  }
  return { freq, grade, sentences };
}

/**
 * Every three-letter run English actually writes.
 *
 * A made-up word has to be decodable or it is not testing decoding. Swapping
 * one letter produced clazsroom and clitped -- zs and tp are runs no English
 * word contains, so a child rejects them on sight without reading them,
 * which is the failure this is here to prevent. Taking the runs off the
 * dictionary rather than writing a list of banned pairs means the rule is
 * whatever English does, not whatever anybody remembered.
 */
export function trigrams(words) {
  const t = new Set();
  for (const w of words) for (let i = 0; i + 3 <= w.length; i++) t.add(w.slice(i, i + 3));
  return t;
}

/** Real English words, lowercase only, so proper nouns stay out. */
function dictionary() {
  const d = new Set();
  for (const w of readFileSync("/usr/share/dict/words", "utf8").split("\n")) {
    if (/^[a-z]+$/.test(w)) d.add(w);
  }
  return d;
}

/* ------------------------------------------------------------- syllables */

/**
 * Syllables, counted the way a teacher counts them at the board.
 *
 * Vowel groups, less a silent final e, plus one back for a consonant-le
 * ending, which is the one place the silent e rule and the syllable rule
 * disagree: table is two, not one.
 */
export function syllables(w) {
  const s = w.toLowerCase();
  let groups = (s.match(/[aeiouy]+/g) || []).length;
  if (/[^aeiou]e$/.test(s) && !/[^aeiou]le$/.test(s)) groups -= 1;
  if (/[^aeioul]le$/.test(s)) groups += 1;
  // didn't has one vowel and two syllables: the n carries the second, which
  // don't does not do, so the n has to follow a consonant.
  if (/[^aeiou]n't$/.test(s)) groups += 1;
  // dry-ing, fly-ing, say-ing, cop-y-ing. The y and the i are one run of
  // vowel letters and two syllables, so the count read flying, crying,
  // saying and buying as one syllable each and put them on single-syllable
  // cards in fifteen lessons. Word-initial y is the consonant, and yield
  // keeps its one syllable.
  groups += (s.slice(1).match(/yi/g) || []).length;
  return Math.max(1, groups);
}

/* --------------------------------------------------------------- pattern */

/** Alternatives on /, with _ standing for one letter. */
export const alts = (q) =>
  String(q).split("/").map((a) => a.replace(/[^a-zA-Z_']/g, "")).filter(Boolean);

/**
 * Where in a word a pattern has to sit.
 *
 * The page matches a pattern as a bare substring, which is fine when it is
 * choosing between ten hand-written words and useless when it is choosing
 * between seven thousand: cl matched article and cycle, a_e matched water
 * and label, and a teacher would have been handed those as blend and
 * silent-e words.
 *
 * The position is not written down anywhere, so it is learned from the
 * words a teacher already wrote. reading-part-words.json holds ten real
 * words for most parts; if they nearly all start with the pattern it is an
 * initial one, if they nearly all end with it it is a final one. That is
 * the same judgement a person would make from the same list, and it
 * updates itself when the bank does.
 */
const SUFFIXED = "(s|es|ed|d|ing|ly|er|est)?";
export function placeOf(key, q) {
  if (q.includes("_")) return "vce";
  if (/^-/.test(q)) return "final";
  if (/-$/.test(q)) return "initial";
  const bank = (PARTW[key] || {}).real || [];
  if (bank.length >= 5) {
    const a = alts(q).map((x) => x.toLowerCase());
    const starts = bank.filter((w) => a.some((x) => w.toLowerCase().startsWith(x))).length;
    const ends = bank.filter((w) =>
      a.some((x) => new RegExp(x + SUFFIXED + "$", "i").test(w))).length;
    if (starts / bank.length >= 0.8) return "initial";
    if (ends / bank.length >= 0.8) return "final";
  }
  return "anywhere";
}

/**
 * Does this word carry this pattern, in the place the pattern belongs?
 *
 * The silent-e case is its own rule because the letters alone cannot say
 * it: label has a, b and e in that order and teaches nothing about a_e.
 * The e has to be the silent one, which means it ends the word or is
 * carrying only an ending behind it -- pancake, mistakes, invited.
 *
 * The same problem shows up on a word family and on an overloaded spelling,
 * and the two need opposite answers.
 *
 * NOT is a family with a few traitors. Checked against the pronouncing
 * dictionary, every aught and ought word says /AO t/ except these, and no
 * letter test can tell you which:
 *
 *   drought   D R AW T     the vowel of "out", not of "ought"
 *   draught   D R AE F T   says "draft"; its gh is /f/ and its au is /AE/
 *   laughter  L AE F T ER  likewise, and it was the top rung of a ladder
 *
 * ONLY is for a spelling so overloaded that the letters are not a weak test
 * but no test at all, so the sheet names its words instead.
 *
 *   "ou" says /AW/ 1440 times across the dictionary (out), /AH/ 561
 *   (touch), /UW/ 523 (soup), /AO/ 175 (four), /ER/ 135 (journey), /OW/ 108
 *   (soul), /UH/ 103 (tour). The French sheet wants /UW/, and had been given
 *   about, touch, house, four, journey and drought.
 *
 *   "ch" says three things and this site teaches all three, on three
 *   different sheets: /k/ in school, /SH/ in chef, /tS/ in chip. Each sheet
 *   held the other two's words -- parachute and machine on the Level 1 /tS/
 *   sheet, children and lunch on the Greek and the French ones. The two rare
 *   sets are listed, so the common one can stay open: it is everything else.
 *
 * Both tables are keyed by the part key the sheet is built under, because
 * the same letters mean different sounds on different sheets. "ou" is /AW/
 * on og2-08 and /UW/ on og5-05, and neither sheet is wrong.
 *
 * Derived from the pronouncing dictionary, then read by hand: pa-sounds.json
 * covers 71% of these words, which is not enough to settle it at build time.
 * Until it is, the answer is written down.
 */
const CH_K = [
  "ache", "anchor", "archaeology", "archive", "biochemist", "biochemistry",
  "chameleon", "chaos", "character", "chemical", "chemically", "chemist",
  "chemistry", "chlorine", "chlorophyll", "choir", "cholera", "chorus",
  "chronology", "chrysalis", "echo", "headache", "leprechaun", "mechanic",
  "mechanical", "mechanism", "orchestra", "orchid", "preschool", "psych",
  "psyche", "psychedelic", "psychiatrist", "psychiatry", "psychic",
  "psychologist", "psychology", "psychotic", "schedule", "school",
  "schoolbook", "schooling", "stomach", "tech", "technical", "technician",
  "technique", "technology",
];
const CH_SH = [
  "brochure", "cache", "chalet", "chandelier", "chaperone", "charade",
  "chateau", "chauffeur", "chef", "chic", "chiffon", "chute", "crochet",
  "machine", "machinery", "moustache", "mustache", "parachute",
  "parachuting", "parachutist", "pistachio", "quiche", "ricochet", "sachet",
];

const NOT = {
  "og5-09|aught": new Set(["draught", "laughter", "laughters"]),
  "og5-09|ought": new Set(["drought", "droughts"]),
  "og2-07|gh": new Set(["draught", "draughts"]),
  "og3-04|au": new Set(["draught", "draughts"]),
  // The /tS/ sheet is named by exclusion so it stays open to words added
  // later. Beyond the two sets above: more /k/ words the corpus turned up
  // once the lists were rebuilt, and two proper nouns.
  "dig|ch": new Set([...CH_K, ...CH_SH,
    "schwa", "monarch", "chloride", "chromosome", "scheme", "technicality",
    "michigan", "bosch",
  ]),
};
const ONLY = {
  "og5-01|ch": new Set(CH_K),
  "og5-05|ch": new Set(CH_SH),
  "og5-05|ou": new Set([
    "you", "youth", "youthful", "soup", "soupy", "souffle", "souvenir",
    "group", "grouped", "grouping", "grouper", "regroup", "subgroup",
    "route", "router", "routine", "routinely", "reroute",
    "through", "throughout", "breakthrough",
    "acoustic", "acoustics", "bouquet", "boutique", "caribou", "cougar",
    "coupon", "crouton", "goulash", "mousse", "pirouette", "recoup",
    "rendezvous", "toupee", "troupe", "wounds", "wounded", "wounding",
  ]),
};
/** The endings hits() already lets a pattern carry, so a listed base covers them. */
const SUFFIX = /(s|es|ed|d|ing|ly|er|est)$/;

/**
 * Lessons where the pattern is a morpheme and not a run of letters.
 *
 * Taken from the sequence by name rather than listed here, so a prefix or
 * suffix lesson added later is covered without anybody remembering to come
 * back. The distinction matters because two Level 3 lessons look like
 * morphology and are not: Consonant-le and Final stable syllables are
 * SYLLABLE types, which is why circle, uncle, station and version belong on
 * them -- and why "-cle" and "-tion" must not be tested this way.
 *
 * The bar is deliberately low, because English keeps bound stems: predict is
 * pre + dict and protect is pro + tect, and neither "dict" nor "tect" stands
 * alone. A word is only refused when taking the morpheme off leaves three
 * letters or fewer AND that remnant is not a word -- "list" minus "ist" is
 * "l", "five" minus "ive" is "f", "red" minus "re" is "d". Those had put
 * wrist, twist, drive, thrive, desk, debt and dew on sheets about suffixes
 * and prefixes.
 */
const MORPHEME = new Set(
  SEQ.filter((l) => /prefix|suffix/i.test(l.name || "")).map((l) => l.key),
);
const stemCache = new Map();
/** The stems this sheet's own ten words are built on. */
function bankStems(key, m, where) {
  const ck = `${key}|${m}`;
  if (stemCache.has(ck)) return stemCache.get(ck);
  const out = new Set();
  for (const w of ((PARTW[key] || {}).real || [])) {
    const x = String(w).toLowerCase();
    if (where === "prefix" ? x.startsWith(m) : x.endsWith(m)) {
      out.add(where === "prefix" ? x.slice(m.length) : x.slice(0, -m.length));
    }
  }
  stemCache.set(ck, out);
  return out;
}
function builtFromMorpheme(word, q, key) {
  if (!MORPHEME.has(key.split("|")[0])) return true;
  const where = /-$/.test(q) ? "prefix" : /^-/.test(q) ? "suffix" : null;
  if (!where) return true;
  // A key may name alternatives -- "con-/com-" is one sheet teaching both --
  // and a word only has to be built from one of them. Splitting that key on
  // its outer hyphens alone leaves "con-/com", which nothing starts with, so
  // this rule emptied the whole con- sheet until alts() was asked instead.
  return alts(q).some((a) => builtFromOne(word, a, where, key));
}
function builtFromOne(word, a, where, key) {
  const m = a.replace(/^-|-$/g, "");
  if (!m) return true;
  // The ending hits() allowed comes off first: "listing" is list + ing, and
  // testing it whole would read the "ist" in the middle as the suffix.
  const bare = where === "suffix" && !word.endsWith(m) ? word.replace(SUFFIX, "") : word;
  if (where === "prefix" ? !bare.startsWith(m) : !bare.endsWith(m)) return false;
  const rest = where === "prefix" ? bare.slice(m.length) : bare.slice(0, -m.length);
  // Three letters, not two. "es" and "on" are both words, so two let iron
  // onto the ir- sheet, and comes and cones onto the con- one: a two-letter
  // prefix leaving a two-letter remnant has not found a morpheme, it has
  // found a coincidence. Nothing real is lost -- immobile still leaves
  // mobile, illegal leaves legal, import leaves port.
  if (rest.length < 3) return false;
  // A free word is a stem. So is a bound one the sheet itself is built on:
  // protect, produce, progress, provide and project give tect, duce, gress,
  // vide and ject, none of which stands alone and all of which are real
  // morphology. What that leaves out is "blem", "ader" and "ble".
  return DICT.has(rest) || DICT.has(`${rest}e`) || bankStems(key, m, where).has(rest);
}

export function hits(q, w, place = "anywhere", key = "") {
  const word = String(w).toLowerCase();
  const stem = word.replace(SUFFIX, "");
  if (NOT[key] && (NOT[key].has(word) || NOT[key].has(stem))) return false;
  if (ONLY[key] && !(ONLY[key].has(word) || ONLY[key].has(stem))) return false;
  if (!builtFromMorpheme(word, q, key)) return false;
  return alts(q).some((a0) => {
    const a = a0.toLowerCase();
    if (place === "vce") {
      // Silent e, and the long vowel it makes. Two things the letters alone
      // do not tell you, both of which put wrong words on a VCe list:
      // leaves and disease match a-consonant-e and say nothing about it,
      // because the a belongs to a vowel team; passage and surface match
      // and say nothing either, because the a is a schwa. So the test is
      // that the word ends in a VCe word a child has already read as one.
      const known = (PARTW[key] || {}).real || [];
      const tails = known.filter((x) => new RegExp(
        a.replace(/_/g, "[bcdfghjklmnpqrstvwxz]") + "$", "i").test(x));
      // A one-syllable word is the VCe word, so it has nothing to end in.
      // The compound rule is for the longer ones built on top of it.
      if (!tails.length || syllables(word) === 1) {
        return new RegExp("(?<![aeiou])" + a.replace(/_/g, "[bcdfghjklmnpqrstvwxz]") +
          SUFFIXED + "$", "i").test(word);
      }
      // No vowel in front of the VCe vowel, or the tail match is an
      // accident of spelling: because, cause, house and mouse all end in
      // use and none of them is a u_e word.
      return tails.some((t) => word.length > t.length &&
        new RegExp("(?<![aeiou])" + t + SUFFIXED + "$", "i").test(word));
    }
    const body = a.replace(/_/g, "[a-z]");
    if (place === "initial") return new RegExp("^" + body, "i").test(word);
    if (place === "final") return new RegExp(body + SUFFIXED + "$", "i").test(word);
    return new RegExp(body, "i").test(word);
  });
}

/**
 * Which patterns a skill teaches, and under which key.
 *
 * A part is its own key, so the ow page never shows oa words. The skill's
 * own key takes every part it has, because "all together" is exactly that.
 */
/**
 * The patterns of a skill that is taught whole and never split.
 *
 * Nine skills in the sequence have no entry in the splits file, no spelling
 * pattern and no part-words: they are taught as one page, so nothing ever
 * needed to name their parts. The bank is keyed off those parts, so each of
 * them built an empty list, and an empty list is what the lesson builder
 * falls back on -- straight past the bank to the lesson's own ten, which on
 * a Level 3 page are single-syllable words. A teacher who turned the
 * multisyllabic switch on for Long i was handed night, light, high, pie,
 * tie, my under a heading that says multisyllabic.
 *
 * These are not splits. Writing them into reading-skill-splits.json would
 * give each one sub-pages -- Long i · igh, Long i · ie -- in the builder,
 * the spelling banks, the word sorts and the passages, which is a sequence
 * change nobody asked for. They are only what a word has to carry to belong
 * on the skill's list, so they live here, where only the bank reads them,
 * and they fill the whole-skill key alone.
 *
 * The bank matches spelling, not sound, the same as every list already in
 * it: ee-ea holds instead and already, oa-ow holds power and flower. These
 * follow that rule rather than a stricter one, with two exceptions, because
 * a skill named for one sound can afford a stray less than ee-ea can.
 *
 * Long a drops the ea and ey of its own name. Both spellings say long a in
 * one syllable -- great, break, they, obey -- and almost never in two:
 * every multisyllabic ea and ey the corpus holds is reading, meaning, money,
 * honey. ai, ay and eigh carry the sound on their own.
 *
 * Long i drops the y of its own name for the same reason the other way
 * round. Final y says long i in cry and sky and long e in every, only,
 * nobody, which is what a y list on this page filled up with.
 */
const WHOLE_SKILL_PATTERNS = {
  "er-ir-ur": ["er", "ir", "ur"],
  "long-a": ["ai", "ay", "eigh"],
  "long-e": ["ea", "ee", "ey", "ie", "ei"],
  "long-i": ["igh", "ie"],
  "long-o": ["oa", "oe", "ow"],
  "long-u": ["ue", "ew", "eu"],
  "teams-all": [
    "ai", "ay", "ea", "ee", "ey", "ie", "ei", "igh",
    "oa", "oe", "ow", "ue", "ew", "eu", "oo", "ou",
  ],
};

/**
 * Where the letter run is not the grapheme the skill teaches.
 *
 * Every other list in this bank gets away with matching letters, because
 * its spellings are its own: a word with ai in it is an ai word. Long u is
 * not like that. Its three spellings are the most borrowed runs in English,
 * and matching them by letter filled the sheet with question, squeaking,
 * vague, tongue, sideways, homework and sewing -- eight words in the first
 * ten that a child would read with the wrong sound.
 *
 * Four of the five ways that happens are rules:
 *
 *   qu       q brings its own u. question, squeak, banquet, bouquet.
 *   gu       and so does hard g. guess, guest.
 *   -gue -que   the silent ue that keeps them company at the end of a
 *            word. vague, tongue, league, plaque, unique, catalogue.
 *   sew      says long o, not long u. sewing, sewer, sewage.
 *
 * The fifth is a seam, and it has no rule. In sideways, homework and
 * rewrite the e ends one part of the word and the w starts the next; in
 * influence and museum the u ends one syllable and the e starts the next.
 * Nothing in the spelling separates rewrite from renewal or driveway from
 * nephew, so those words are named, one at a time.
 *
 * argue is named the other way. It ends in -gue like vague and tongue and
 * is the one common word where that ue is the sound.
 */
const LOOKALIKES = {
  // Soft c and g are not a sound the dictionary has to settle. They are a
  // position: c and g say /s/ and /j/ when e, i or y follows them, and
  // their hard sounds everywhere else. A word with no c or g in that
  // position is not a soft c or soft g word at all, whatever its letters,
  // and that is most of what was on this sheet -- paragraph, playground,
  // forgot, grocery, argue, guessing, ignore, groove.
  //
  // What the position does not settle is the other direction. get, give,
  // girl, gift, begin, tiger, together, target, forget, gear and geese all
  // put e or i after a g that stays hard, and English has no rule for
  // which, only a list. The dictionary catches those it knows; the rest
  // are named. Soft c has almost none, which is why this is mostly about g.
  "og3-01": {
    rules: [],
    before: { c: /c[eiy]/, g: /g[eiy]/ },
    seams: new Set([
      "get", "gets", "getting", "forget", "forgets", "forgetting",
      "give", "gives", "given", "giving", "forgive", "forgiven",
      "girl", "girls", "gift", "gifts", "gill", "gild", "gird",
      "begin", "begins", "beginning", "beginner", "giggle", "giggling",
      "gear", "gears", "geese", "gecko", "geyser", "gimmick",
      "tiger", "tigers", "eager", "eagerly", "together", "altogether",
      "target", "targets", "cygnet",
    ]),
    keep: new Set(),
  },
  // Long o's trouble is ow, and ow is the least predictable run in
  // English. power and lower, howl and bowl, down and known, tower and
  // mower are the same five letters saying two different things, and no
  // rule tells them apart. Four groups do have rules -- down, pow, the
  // oar of board and cupboard, and broad -- and the rest of the /ow/
  // words are named. oa and oe are steadier, and fail only at a seam:
  // micro-wave, no-where, who-ever, do-able, po-et.
  "long-o": {
    rules: [/down/, /pow/, /oar/, /broad/],
    seams: new Set([
      // ow saying its other sound
      "flower", "flowering", "sunflower", "tower", "vowel", "towel",
      "trowel", "crowded", "crowbar", "somehow", "however", "growling",
      "frowning", "browsing", "browning", "allow", "allowance", "plowing",
      "chowder", "shower", "waterfowl", "owl", "owlet", "coward", "drowsy",
      // bow and bowing are both words, said two ways, so neither is safe
      "bowed", "bowing",
      // ow saying neither one
      "toward", "towards",
      // a seam: the o ends one word and the w, e or a starts the next
      "microwave", "nowhere", "whoever", "whatsoever", "doable",
      "coexist", "radioactive",
      // o and e as two sounds, not one
      "poetic", "poetry", "koala",
      // ow saying something else again
      "knowledge", "acknowledge", "acknowledged", "acknowledgement",
      "townspeople",
      // o and e as two sounds
      "poem", "poet", "poems", "poets",
      // the single-syllable list has the same split, and no more rule
      "how", "now", "cow", "vow", "brow", "plow", "chow", "scow",
      "crown", "brown", "town", "gown", "frown", "clown", "crowd",
      "growl", "howl", "prowl", "scowl", "fowl", "cowl", "drown", "drow",
      // oe saying neither
      "shoe", "canoe", "does",
      // a name, which carries no rule at all
      "roanoke",
    ]),
    keep: new Set(["bowl", "bowls", "bowling", "bowler"]),
  },
  // Long e is the widest list in the sequence and the one with the most
  // ways to go wrong, because ea alone says four sounds: /ee/ in reading,
  // /e/ in bread, /ay/ in great and /er/ in learn.
  //
  // Most of that is rules, because the /e/ words come in families that
  // share a whole word: head, stead, heav, ready, break, great, eather,
  // easure, ealth, sweat, dead, deaf, death, bread, spread, thread.
  //
  // ie carries its own rule, the mirror of long i's. Here ie before a
  // consonant is the right one -- chief, field, piece, believe, yield --
  // and ie at the end of a word or before d, r or s is the long i of
  // applied and magpie, or the two sounds of carried and series. That one
  // rule settles about forty-five words.
  //
  // What is left is named: the er of early and learn, which no rule
  // separates from the ear of near and nearly; the ay of obey and survey;
  // and the words where e and a are two sounds, as in idea and area.
  "long-e": {
    rules: [
      /eigh/, /iew/, /ie(?![fclvgpz])/,
      /head/, /stead/, /heav/, /ready/, /break/, /great/,
      /eather/, /easure/, /ealth/, /sweat/, /dea[dft]/,
      /bread|spread|thread|dread/, /eau/, /heart/,
    ],
    seams: new Set([
      // ea saying er, which near and nearly do not
      "early", "earth", "earthquake", "earn", "earning", "earnest",
      "eardrum", "learn", "learned", "learning", "learner", "search",
      "searching", "searcher", "searchable", "research", "researcher",
      "heard", "pearl", "rehearsal",
      // ea saying air, and tear, which is two words spelled one way
      "bearing", "bearer", "wearing", "tearing",
      "bear", "bears", "wear", "wears", "tear", "tears", "pear", "pears",
      // ea saying e, with no family to put it in
      "jealous", "weapon", "meadow", "peasant", "pleasant", "unpleasant",
      "threaten", "ocean", "breath", "breaths", "breathless",
      // e and a as two sounds
      "idea", "area", "urea", "linear", "nuclear", "cereal", "pancreas",
      "creation", "creative", "reaction", "reagent", "delineate",
      "preamble", "acreage",
      // ey saying long a
      "obey", "survey", "surveying", "surveyor", "convey", "grey",
      "greyhound",
      // ei saying long a, long i, or neither
      "heifer", "foreign", "sovereignty", "surveillance", "seismic",
      "seismograph",
      // be + ing, not a vowel team
      "being",
      // ei saying long a, and the ey of eye saying long i
      "vein", "veins", "veil", "reign", "rein", "beige", "eye", "eyes",
    ]),
    keep: new Set(),
  },
  // Long i has the same trouble, and one rule more.
  //
  //   eigh   says long a almost everywhere it appears: eighty, eighteen,
  //          neighbor, weighed, freight, sleigh. height is the exception
  //          English is famous for, so it is named.
  //   iew    says long u: review, preview, interview, viewer.
  //   ie     before a consonant says long e: chief, field, piece, believe,
  //          yield, niece. Before n or t it is not one sound at all --
  //          science, quiet, client, patient, ancient each break between
  //          the i and the e, and the long i there is the i on its own.
  //   igh    is reliable, except where the g ends one word and the h
  //          starts the next. bighead.
  //
  // That leaves ie at the end of a word or before d, r or s, which is
  // where untie and magpie live, and applied, satisfied, qualified and
  // allies with them. It is also where carried, easier, studied, happiest
  // and forties live, and nothing separates the two: carry and apply both
  // end in a consonant and a y, and the y says long e in one and long i in
  // the other. So those are named, one at a time, the same as long u's
  // seams.
  "long-i": {
    rules: [/eigh/, /iew/, /ie(?![drs]|$)/],
    seams: new Set([
      // -y turning to -ie, where the y said long e
      "easier", "easiest", "carried", "carrier", "buried", "copied",
      "hurried", "unhurried", "happier", "happiest", "saltier", "studied",
      "varied", "steadier", "emptier", "worried", "bodied", "forties",
      // ie saying long e on its own
      "barrier", "chandelier", "pannier", "glacier", "cashier", "terrier",
      "frontier", "colliery", "sierra", "series", "species", "prairie",
      "calorie", "diesel", "pier", "pierce", "soldier", "goldie",
      // the i says long i and the e is its own sound after it
      "hierarchy",
      // g ends one word, h starts the next
      "bighead",
    ]),
    keep: new Set(["height", "heights", "heighten", "heightened"]),
  },
  "long-u": {
    rules: [/qu/, /gu[ei]/, /[gq]ue(s|d|ing|ness|ly)?$/, /sew/],
    seams: new Set([
      // a silent e meeting the w of the next word, or re- doing the same
      "sideways", "sidewalk", "somewhere", "elsewhere", "homework",
      "framework", "piecework", "typewriter", "driveway", "gateway",
      "causeway", "farewell", "rewrite", "reward", "rewarding", "rewind",
      // u ending one syllable, e starting the next
      "influence", "influenza", "influential", "fluency", "cruelty",
      "nucleus", "museum", "malleus", "duet", "duel", "pueblo", "silhouette",
      // borrowed whole, and they kept the sound they came with
      "milieu",
      // names, which carry no rule at all
      "lewis", "pasteur",
    ]),
    keep: new Set(["argue", "argued", "argues", "arguing"]),
  },
};

/**
 * The sound a lesson teaches, read off the lesson's own words.
 *
 * The letter rules above are hand-written, and hand-written is the wrong
 * shape for this: there are two hundred and thirty lists and every one of
 * them matched letters. og1-02 is the open-syllable lesson, where the
 * vowel says its name, and forty-seven of its fifty-one words said the
 * short sound instead. og3-01 teaches soft g and filled up with garden,
 * green and got. og5-06 teaches the scribal o of love and come and filled
 * up with only, over and open. og2-08 teaches the ow of cow and filled up
 * with window, yellow and snowflake.
 *
 * None of that needs naming, because the answer is already written down
 * twice: the lesson's own ten words say which sound it means, and the
 * pronouncing dictionary says which sound a word makes. So the allowed
 * sounds are read off the ten, and every candidate is held to them.
 *
 * The dictionary has no opinion on two words in three -- a third are not
 * in it, and many of the rest have more sounds than boxes, which is what a
 * schwa does to a word. No opinion means the word passes, and the letter
 * rules above are what still catches it. This narrows the lists; it does
 * not empty them.
 */
const LESSON_WORDS = (() => {
  const out = new Map();
  for (const row of SEQ) out.set(row.key, (row.words || []).map((w) => String(w).toLowerCase()));
  for (const p of SPELL) {
    const got = out.get(p.key) || [];
    out.set(p.key, got.concat(
      (p.parts || []).flatMap((q) => (q.words || []).map((x) => String(x.word).toLowerCase())),
    ));
  }
  return out;
})();

/**
 * Sounds a lesson teaches that its own ten do not happen to show.
 *
 * The th of this, that and then. The digraph lesson's four words are ship,
 * chin, thin and when, so the ten say th is /th/ and never /th/ as in
 * mother -- but the lesson is about the digraph, and both are it. Without
 * this, twenty-two true th words come off the sheet.
 */
const ALSO_SAYS = { th: ["DH"] };

/**
 * Does the word make one of the sounds this lesson teaches?
 *
 * True also means "the dictionary had nothing to say", which is the answer
 * two times in three. Only a spelling the dictionary resolves, to a sound
 * the lesson does not teach, comes back false.
 */
export function saysItsSound(skill, patterns, word) {
  const bare = patterns.map((q) => String(q).replace(/-/g, ""));
  const allow = allowedSounds(skill, bare);
  const boxes = boxesOfWord(word);
  let wrong = false;
  for (const g of bare) {
    const want = allow.get(g);
    if (!want) continue;
    // A letter inside another grapheme is not that grapheme. The g of
    // nothing and morning belongs to ng, so those words carry no g at all
    // and were only ever on the soft-g sheet because a letter matched.
    // Only for a single letter. There the reading is not in doubt: the g of
    // nothing is inside ng and the word carries no g. For a longer spelling
    // the reader's own segmentation is the thing in doubt -- it reads
    // hopeful without finding an o_e -- so the sound check below is left to
    // judge those on its own.
    // A split vowel is still that vowel. The o of love and come is boxed as
    // o_e, where the e is silent and the sound is the o's own, so the word
    // does carry an o -- unlike the g of nothing, which is inside ng and
    // says nothing by itself. Six of the scribal-o lesson's own ten are
    // love, some, glove, come, done and above.
    const split = `${g}_e`;
    if (boxes && g.length === 1 && knownGrapheme(g) && word.includes(g)
        && !boxes.includes(g) && !boxes.includes(split)) {
      // A swallowed letter only condemns a word that uses none of the
      // lesson's spellings. The g of nothing is inside ng and the word
      // carries no c either, so nothing is not a soft-g word. But the e of
      // supper is inside er while its u is a box of its own, and the u is
      // what the VC/CV lesson is teaching there; the same for the y of
      // played, inside ay, beside an -ed the suffix lesson is about.
      // A suffix never forms a box of its own -- played is p, l, ay, e, d --
      // so a spelling of more than one letter is looked for in the word
      // itself, while a single letter still has to stand as its own box.
      const elsewhere = bare.some((other) => other !== g
        && (boxes.includes(other) || (other.length > 1 && word.includes(other))));
      if (!elsewhere) wrong = true;
      continue;
    }
    const s = soundOfLetter(word, g);
    if (s === null) continue;
    if (want.has(s)) return true;
    wrong = true;
  }
  return !wrong;
}

// Cached: the lesson's ten are read once per skill, not once per candidate.
// Without this the bank takes minutes instead of seconds, because every
// word re-derived the whole lesson's sounds before being judged by them.
const ALLOW_CACHE = new Map();
/**
 * The sound of a letter, asking after the split vowel where there is one.
 *
 * soundOf("love", "o") is null, because the box is o_e and no box is a bare
 * o. soundOf("love", "o_e") is AH, and soundOf("alone", "o_e") is OW, which
 * is the whole difference between a scribal o and a long one.
 */
const soundOfLetter = (w, g) => {
  const direct = soundOf(w, g);
  if (direct !== null || g.length !== 1) return direct;
  const boxes = boxesOfWord(w);
  return boxes && boxes.includes(`${g}_e`) ? soundOf(w, `${g}_e`) : null;
};

const allowedSounds = (skill, graphemes) => {
  const ck = `${skill}|${graphemes.join(",")}`;
  if (ALLOW_CACHE.has(ck)) return ALLOW_CACHE.get(ck);
  const allow = new Map();
  for (const w of LESSON_WORDS.get(skill) || []) {
    for (const g of graphemes) {
      const s = soundOfLetter(w, g);
      if (s) allow.set(g, (allow.get(g) || new Set()).add(s));
    }
  }
  for (const [g, extra] of Object.entries(ALSO_SAYS)) {
    if (allow.has(g)) for (const s of extra) allow.get(g).add(s);
  }
  ALLOW_CACHE.set(ck, allow);
  return allow;
};

/** Whether the word says what the skill teaches, not just spells it. */
export function saysTheSound(skill, word, patterns) {
  const L = LOOKALIKES[skill];
  if (!L) return true;
  const w = String(word).toLowerCase();
  if (L.keep.has(w)) return true;
  if (L.seams.has(w)) return false;
  if (L.rules.some((r) => r.test(w))) return false;
  // Where a spelling only counts in one position, the word has to put it
  // there. At least one of the lesson's own spellings must qualify.
  if (L.before && patterns) {
    const bare = patterns.map((q) => String(q).replace(/-/g, ""));
    const ruled = bare.filter((g) => L.before[g]);
    if (ruled.length && !ruled.some((g) => L.before[g].test(w))) return false;
  }
  return true;
}

/**
 * Some lessons teach a structure rather than a sound: where a letter sits, or
 * how a word was built. A spelling pattern cannot express that. vccv's pattern
 * is the bare vowels a, e, i, u, so every word holding an "a" matched; og3-06's
 * is "i" and "y", so "into", "nothing" and "window" landed on a sheet about y
 * changing to i, and og2-14's is the doubled letters, so "all" and "will" came
 * to a lesson about doubling before a suffix when nothing in them doubled.
 *
 * These rules answer what the pattern cannot: does the word demonstrate the
 * rule? Each is checked below against the lesson's own authored words, because
 * a rule that rejects what the author chose is the wrong rule.
 */
const IE_BASE =
  /(movie|cookie|rookie|calorie|serie|specie|zombie|brownie|genie|prairie|eerie|collie|birdie|newbie|hippie|veggie)/;
const ONE_SOUND = /^(th|sh|ch|ph|wh|gh|ck)$/;

// Open syllables, read off the repo's own syllable splitter rather than
// guessed at with a regex. A vowel at the end of a syllable says its long
// sound, and both halves of that have to be true: the division has to put
// the vowel last, and the dictionary has to agree the vowel is long.
//
// Spelling alone cannot do it. be/tween and se/cret are open before a blend,
// so any rule counting one consonant drops them; rab/bit and lit/tle are
// closed, so any rule allowing a cluster keeps them. And vowel-length.json
// cannot do it alone either: its own note says unstressed counts as open,
// which is right for dividing ba/nan/a but would put banana on a sheet about
// long vowels. The splitter says where the syllable ends and the dictionary
// says what the vowel says.
// Up here because the rules below check words against it as they load.
const DICT = dictionary();

// Up here for the same reason: a rule below asks whether a word's base is
// one this site uses, and /usr/share/dict/words cannot answer it. web2 is
// both too wide and too narrow -- it vouches for cit, bod, carr and
// vocabular, and it does not hold box.
const { freq: FREQ, grade: GRADE, sentences: SENTS } = corpus();

/** Words a lesson needs that this site's own pages do not happen to use. */
const EXTRA = read("reading-spare-words.json").words || {};

const SPLIT_PRON = read("lib/vowel-length.json");
const NG_SPLIT = new Set(SPLIT_PRON.ngSplit ?? []);
const FIRST_VOWEL = SPLIT_PRON.words;
const CMU_V = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)/;
// The long sound OF THAT VOWEL, not merely a long sound. va-ri-ous ends its
// open syllable on an i that says /e/, which teaches long e and not the long
// i the sheet is for. y is the one letter with two, as in my and happy.
const LONG_OF = { a: ["EY"], e: ["IY"], i: ["AY"], o: ["OW"], u: ["UW"], y: ["AY", "IY"] };

function hasOpenSyllable(w, pats) {
  // The sheet's own vowel has to be the one standing open. og1-02|i is about
  // i, and anything and carrying end their open syllable on a y, so they
  // belong to neither the i sheet nor a lesson whose ten are he, go and hi.
  const want = Array.isArray(pats) && pats.length
    ? new Set(pats.map((q) => String(q).replace(/-/g, "")).filter((q) => q.length === 1))
    : null;
  // The site's own vocabulary decides what a word is here, never
  // /usr/share/dict/words. The splitter reads compounds, and the system
  // dictionary holds "ween", so a full dictionary divides between as
  // bet-ween and hides the open syllable the lesson is about.
  const r = splitWord(w, (x) => FREQ.has(x), (x) => FIRST_VOWEL[x] ?? null, (x) => NG_SPLIT.has(x));
  if (!r) return false;
  for (const sounds of readingsOf(w)) {
    const vs = sounds.filter((p) => CMU_V.test(p));
    // One vowel sound per syllable. Where the two disagree the split is not
    // to be trusted -- the splitter reads times as ti/mes and leaves as
    // lea/ves, each one syllable with one vowel sound -- so that reading is
    // passed over rather than used to vouch for the word.
    if (vs.length !== r.types.length) continue;
    for (let i = 0; i < r.types.length; i++) {
      if (r.types[i] !== "open") continue;
      const part = r.parts[i];
      const letter = part[part.length - 1];
      if (want && want.size && !want.has(letter)) continue;
      if (!(LONG_OF[letter] || []).includes(vs[i])) continue;
      return true;
    }
  }
  return false;
}

/**
 * Words that look like a final-y form and are not.
 *
 * Putting the y back is the rule, and these are where it lands on a word by
 * accident: a barrier is not built from barry, nor a terrier from terry, a
 * harrier from harry, a collier from colly or a clothier from clothy. The
 * dictionary lists every one of those bases, so nothing mechanical tells
 * them from carrier, crier, flier, drier and fancier, which are all built
 * the proper way. English has no rule here, only a list.
 */
const NOT_FINAL_Y = new Set(["barrier", "terrier", "harrier", "collier", "clothier"]);

/** The word a final-y form was built from, with its y restored. */
const Y_ENDINGS = [/iers$/, /iest$/, /iness$/, /iful$/, /ies$/, /ied$/, /ier$/, /ily$/];
export function finalYBase(w) {
  // y holds its place before -ing, and only where it was the final y:
  // cry-ing and bury-ing, not delay-ing or enjoy-ing, whose y is half of a
  // vowel team and never changes.
  if (/[bcdfghjklmnpqrstvwxz]ying$/.test(w)) return w.slice(0, -3);
  for (const re of Y_ENDINGS) if (re.test(w)) return w.replace(re, "y");
  return null;
}

/**
 * Words that end in a suffix's letters without ever having had the suffix.
 *
 * The base test asks whether what is left is a word this site uses, and
 * these are where that lands on one by accident: forest is not for + est,
 * listen is not list + en, story is not store + y. There is no rule to be
 * had, only the list, the same as the hard g of get and give.
 */
const NOT_SUFFIXED = new Set([
  // -est, where the letters are part of the word
  "forest", "honest", "modest", "digest", "interest", "earnest", "harvest",
  "contest", "protest", "request", "suggest", "arrest", "invest", "conquest",
  "tempest", "molest", "detest", "infest", "manifest", "midwest", "bequest",
  // -en
  "mitten", "listen", "pollen", "sixteen", "chicken", "baleen", "kitten",
  "garden", "siren", "oxygen", "hyphen", "often", "women", "children",
  "citizen", "linen", "oven", "raven", "heaven", "seven", "eleven", "dozen",
  "molten", "sudden", "warren", "burden", "sullen", "solemn",
  // -y, nouns that merely end in one
  "every", "story", "carry", "battery", "tiny", "busy", "ready", "forty",
  "city", "sixty", "eighty", "copy", "army", "vary", "pony", "ruby", "treaty",
  "county", "factory", "auditory", "multiply", "difficulty", "delivery",
  "recovery", "discovery", "treasury", "scary", "very", "many", "only",
  "early", "body", "duty", "party", "lady", "baby", "puppy", "penny", "berry",
  "cherry", "candy", "daisy", "hobby", "memory", "library", "grocery",
  "category", "community", "activity", "university", "company", "country",
  "family", "enemy", "study", "hurry", "worry", "marry", "empty", "apply",
  "reply", "supply", "deny", "rely", "bury", "carry", "ally", "jury", "glory",
  // -y again: nouns built with a different suffix altogether, and two
  // combining forms the Greek lessons put in the vocabulary, which are not
  // words at all. mary is somebody's name.
  "mary", "graphy", "logy", "servery", "bravery", "policy", "subsidy",
  "dependency", "sensory", "honesty", "monarchy", "photography", "regulatory",
  "victory", "injury", "symphony", "economy", "anatomy", "autonomy",
  "philosophy", "geography", "biology", "geology", "theory", "memory",
]);

/**
 * The base a vowel suffix was added to, or null.
 *
 * The base has to be a word THIS SITE USES, not one web2 lists. Asked of
 * the dictionary, every is ever, story is store, city is cit, body is bod,
 * carry is carr, sudden is sudd and vocabulary is vocabular, and a lesson
 * about adding -y to dust fills up with words that never had a suffix. The
 * site's own vocabulary knows jump, land, dust and wind and knows none of
 * those stems.
 */
const VOWEL_SUF = ["ed", "ing", "est", "en", "es", "y"];
const DOUBLED = /([bcdfglmnprstz])\1$/;
export function suffixBase(w, suf) {
  if (!w.endsWith(suf) || w.length < suf.length + 3) return null;
  const stem = w.slice(0, -suf.length);
  const c = [stem, stem + "e"];                                  // jump, bake
  if (DOUBLED.test(stem)) c.push(stem.slice(0, -1));             // hopped -> hop
  if (/i$/.test(stem)) c.push(stem.slice(0, -1) + "y");          // carried -> carry
  if (/[bcdfghjklmnpqrstvwxz]{2}$/.test(stem))
    c.push(stem.slice(0, -1) + "e" + stem.slice(-1));            // hungry -> hunger
  return c.find((x) => x.length >= 3 && FREQ.has(x)) || null;
}

// The mirror of the open syllable, for the short-vowel lessons: a syllable
// that ends on a consonant, with the lesson's own vowel saying its short
// sound. Short a and short o both have two readings in the dictionary,
// which is the same vowel in cot and caught.
const SHORT_OF = { a: ["AE"], e: ["EH"], i: ["IH"], o: ["AA", "AO"], u: ["AH"] };

function hasShortClosed(w, pats) {
  const want = Array.isArray(pats) && pats.length
    ? new Set(pats.map((q) => String(q).replace(/-/g, "")).filter((q) => q.length === 1))
    : null;
  const vowelOf = (part) => {
    const m = part.match(/[aeiou]/g);
    return m && m.length === 1 ? m[0] : null;
  };
  const fits = (part, sound) => {
    if (syllableType(part) !== "closed") return false;
    const v = vowelOf(part);
    if (!v || (want && want.size && !want.has(v))) return false;
    return (SHORT_OF[v] || []).includes(sound);
  };
  const r = splitWord(w, (x) => FREQ.has(x), (x) => FIRST_VOWEL[x] ?? null, (x) => NG_SPLIT.has(x));
  const readings = readingsOf(w);
  for (const sounds of readings) {
    const vs = sounds.filter((p) => CMU_V.test(p));
    // A word the splitter will not divide is one syllable, and then the word
    // is the syllable: bed, pig, hop. used is closed too and says /yoo/, so
    // the sound is what keeps it off a short-vowel sheet, not the shape.
    if (!r) { if (vs.length === 1 && fits(w, vs[0])) return true; continue; }
    if (vs.length !== r.types.length) continue;
    for (let i = 0; i < r.types.length; i++) if (fits(r.parts[i], vs[i])) return true;
  }
  // Nothing to read it with -- nut is not in the pronouncing dictionary at
  // all -- so the shape answers alone. That is what the bank did for every
  // such word before this rule existed; the closed syllable is new.
  if (!readings.length) {
    const shape = (part) => {
      const v = (part.match(/[aeiou]/g) || []);
      return syllableType(part) === "closed" && v.length === 1 && (!want || !want.size || want.has(v[0]));
    };
    return r ? r.parts.some(shape) : shape(w);
  }
  return false;
}

export const BUILDS = {
  // One syllable ending in its vowel is the lesson itself: he, go, she. For
  // anything longer the word has to hold a syllable that ends in a long
  // vowel, which is what lit-tle, ap-ple, rab-bit and writ-ten do not.
  // One syllable ending on its vowel is the lesson itself: he, go, she. No
  // vowel may come before it, or cycle and style slip in on their silent e.
  "og1-02": (w, pats) => /^[^aeiouy]*[aeiouy]$/.test(w) || hasOpenSyllable(w, pats),
  // Two syllables VC/CV: two consonants stand between the vowels and the word
  // splits between them. y is the consonant in can-yon and the vowel in
  // sun-ny, so both readings are tried. A lone x splits too (ex-act): one
  // letter, two sounds. A digraph is one sound and never splits, so "whether"
  // and "washed" are not VC/CV words.
  vccv: (w) => {
    for (const [V, C] of [
      ["[aeiou]", "[bcdfghjklmnpqrstvwxyz]"],
      ["[aeiouy]", "[bcdfghjklmnpqrstvwxz]"],
    ]) {
      const re = new RegExp(`${V}(?:${C}{2,}|x)${V}`, "g");
      for (const m of w.match(re) || []) {
        const cl = m.slice(1, -1);
        // A digraph is one sound and never splits: whe-ther, wa-shed.
        if (cl.length === 2 && ONE_SOUND.test(cl)) continue;
        // Consonant-le takes the consonant before it, so one consonant there
        // leaves the first syllable open: ta-ble and ma-ple are V/CV, while
        // lit-tle and ap-ple keep a consonant on each side.
        if (/l$/.test(cl) && w.endsWith(`${cl}e`) && cl.length < 3) continue;
        return true;
      }
    }
    return false;
  },
  // Final y rule: the base's y changed to i before the suffix, or held its
  // place before -ing. A word whose i was never a y teaches nothing here.
  // movie and series end in -ies with no y behind them.
  // Scribal o: the o that says /u/, as in love, some, month and money. The
  // spelling cannot show it -- love and alone are both o_e -- so the sound
  // has to answer, and where the dictionary cannot read the word the answer
  // is no. That keeps postpone, explode, before and ignore off a sheet
  // whose point is the one sound.
  "og5-06": (w) => {
    const s = soundOfLetter(w, "o");
    return s === "AH" || s === "UH";
  },
  // Short vowels, which are a sound and a shape together: the vowel says its
  // short sound and the syllable it is in closes on a consonant. between,
  // used, leaves and table all spell a taught vowel and none of them says
  // one, and the pronouncing dictionary cannot resolve any of the four, so
  // nothing else was going to keep them off a short-vowel sheet.
  "cvc-mix": (w, pats) => hasShortClosed(w, pats),
  "cvc-a": (w, pats) => hasShortClosed(w, pats),
  // A vowel suffix, which means a base word with one added. Spelling alone
  // cannot see it: forest, honest and digest end in -est without ever
  // having had a suffix, and so do often and listen in -en, speed and need
  // in -ed, king and thing in -ing.
  "og2-12": (w, pats) => {
    if (NOT_SUFFIXED.has(w)) return false;
    const want = (pats && pats.length ? pats : VOWEL_SUF).map((q) => String(q).replace(/-/g, ""));
    return want.some((suf) => {
      // -ly is its own suffix and not this one. simply, probably, gently and
      // generally were arriving on the -y sheet, which is for the y added to
      // a noun: dust, dusty.
      if (suf === "y" && /ly$/.test(w)) return false;
      const base = suffixBase(w, suf);
      if (!base) return false;
      // -es goes on after a hiss and after o: boxes, dishes, benches, buses,
      // potatoes. Every one of the lesson's own ten does. leaves and comes
      // take a bare -s and belong to another lesson.
      if (suf === "es" && !/([sxz]|ch|sh|o)$/.test(base)) return false;
      return true;
    });
  },
  // Put the y back and see whether a word is left. cries gives cry, carried
  // carry, happiest happy, business busy, beautiful beauty, crying cry.
  //
  // Matching the suffix alone was not enough: it took barrier, chandelier
  // and pier for happier's relatives, oily for happily's, and tied and lied
  // for tried's, none of which has a y anywhere behind it. It also let
  // family through on its own -ily. Asking for the base is the rule itself,
  // and a base word is the one thing /usr/share/dict/words is reliable
  // about -- it holds city and carry while holding neither cities nor
  // carried, which is why the finished word cannot be looked up directly.
  "og3-06": (w) => {
    if (NOT_FINAL_Y.has(w)) return false;
    const base = finalYBase(w);
    // Three letters, because the dictionary lists "ly" and would otherwise
    // vouch for lying, as it would for dying and tying if it listed those.
    // Nothing in English puts a y on the end of a two-letter base.
    return !!base && base.length >= 3 && DICT.has(base);
  },
  // Doubling rule: the consonant doubled because a vowel suffix followed.
  // all and will hold ll for the FLOSS rule; little holds it for consonant-le.
  // ll, ss, ff and zz are left out on purpose: those doubles are already in
  // the base, put there by the FLOSS rule, so fill-ed and tall-er double
  // nothing. Every one of this lesson's own ten doubles p, n, t, g or m.
  "og2-14": (w) =>
    /(bb|cc|dd|gg|mm|nn|pp|rr|tt)(ing|ed|er|est|y|en|able|ier|iest|ies)$/.test(w),
  // Suffix -s: a plural or a verb, not a word that merely ends in s. genus and
  // status wear a Latin ending, and discuss ends in the FLOSS double.
  "og1-10": (w) => /[^s]s$/.test(w) && !/(ous|ius|us|is)$/.test(w),
};

/** Whether the word shows the rule the lesson teaches, not just its letters. */
export function demonstrates(skill, word, patterns) {
  const rule = BUILDS[skill];
  return rule ? rule(String(word).toLowerCase(), patterns) : true;
}

// The poison test, run every build: a structure rule has to accept the words
// the lesson was authored with. If it rejects one, the rule is wrong, and
// shipping it would quietly empty the sheet instead of correcting it.
// A spare word has to pass the rule of the lesson it is filed under. The
// list is hand-written, and a hand-written list is where a typo lives: a
// misspelling would otherwise be printed as a real word for a child to read.
for (const [skill, list] of Object.entries(EXTRA)) {
  const bad = list.filter((w) => !demonstrates(skill, String(w).toLowerCase()));
  if (bad.length) {
    throw new Error(
      `reading-spare-words.json: ${skill} holds words that fail its own lesson: ${bad.join(", ")}`,
    );
  }
}

for (const [skill, rule] of Object.entries(BUILDS)) {
  const own = (LESSON_WORDS.get(skill) || []).filter((w) => /^[a-z]+$/.test(w));
  const bad = own.filter((w) => !rule(w));
  if (!own.length) throw new Error(`BUILDS["${skill}"] guards a lesson with no authored words`);
  if (bad.length) {
    throw new Error(
      `BUILDS["${skill}"] rejects its own lesson's words: ${bad.join(", ")}`,
    );
  }
}

/**
 * Lessons the sound check cannot judge.
 *
 * saysItsSound asks what a spelling says. og3-06 does not teach a spelling
 * saying anything: it teaches y changing to i before a suffix. The i of
 * babies sits inside the grapheme ie, so the check reports that the word
 * carries no i at all, and it throws out nine of the lesson's own ten --
 * cried, happier, babies, funniest, tried, puppies, dried, flies, carried.
 * A check that rejects the words a lesson was written with is asking the
 * wrong question of it.
 *
 * Nothing is loosened by this. demonstrates() governs these lessons and is
 * the stricter test: every word has to be a real final-y form, proved by
 * putting the y back and finding a word.
 */
export const SOUND_BLIND = new Set(["og3-06"]);

// Each entry has to earn its place: the check must really reject that
// lesson's own words, and something else must really be judging them.
for (const skill of SOUND_BLIND) {
  const own = (LESSON_WORDS.get(skill) || []).filter((w) => /^[a-z]+$/.test(w));
  const pats = (SPLITS[skill] || []).map((q) => String(q).replace(/-/g, ""));
  const spurned = own.filter((w) => !saysItsSound(skill, pats, w));
  if (!BUILDS[skill]) throw new Error(`SOUND_BLIND has ${skill}, which no rule in BUILDS judges`);
  if (spurned.length * 2 <= own.length) {
    throw new Error(
      `SOUND_BLIND has ${skill}, but the sound check keeps ${own.length - spurned.length} ` +
        `of its ${own.length} authored words, so it is not the wrong question there`,
    );
  }
}

export function keysAndPatterns() {
  const out = new Map();
  const partsOf = (id) =>
    SPLITS[id] || (SPELL.find((p) => p.key === id) || {}).parts?.map((x) => x.part) || [];
  for (const row of SEQ) {
    const parts = partsOf(row.key);
    // Taught whole: the patterns fill the skill's own key and make no parts,
    // because the builder offers no part page to put them on.
    if (!parts.length && WHOLE_SKILL_PATTERNS[row.key]) {
      out.set(row.key, WHOLE_SKILL_PATTERNS[row.key]);
      continue;
    }
    if (parts.length) {
      out.set(row.key, parts);
      for (const q of parts) out.set(`${row.key}|${q}`, [q]);
    } else {
      // No split recorded. The part-words bank still names parts for some,
      // and anything left over falls back to its own name having no pattern
      // to test -- those keys are reported rather than filled with guesses.
      const fromBank = Object.keys(PARTW)
        .filter((k) => k.startsWith(`${row.key}|`))
        .map((k) => k.slice(row.key.length + 1));
      if (fromBank.length) {
        out.set(row.key, fromBank);
        for (const q of fromBank) out.set(`${row.key}|${q}`, [q]);
      } else out.set(row.key, []);
    }
  }
  return out;
}

/* ----------------------------------------------------------------- build */



/**
 * The runs are taken from the words this site uses, not from the whole
 * dictionary. /usr/share/dict/words is wide enough that almost any run
 * appears in something: itp passed on the strength of a word no child will
 * ever meet, so clitped passed with it. The content's own vocabulary is the
 * right standard, because it is the English these children read.
 */
export const TRI = trigrams([...FREQ.keys()].filter((w) => DICT.has(w)));
const KEYS = keysAndPatterns();

/** Words that are real, multisyllabic, and plain enough to put on a list. */
const POOL = [...FREQ.entries()]
  .filter(([w]) => w.length >= 4 && w.length <= 12)
  // A contraction is in no dictionary as one word, so it is vouched for by
  // this site's own use of it instead: didn't appears everywhere here and
  // "didnt" appears in nothing.
  //
  // A POSSESSIVE STILL HAS TO HAVE A REAL WORD IN FRONT OF THE APOSTROPHE.
  // Frequency alone let "nasa's" onto the contractions list, along with
  // rosa's, omar's and patel's: harvested from passages where they are
  // somebody's name, and not words to hand a child cold on a timed list.
  // author's and driver's keep their places, because author and driver are
  // words.
  .filter(([w, n]) => {
    if (w.endsWith("'s")) return n >= 5 && DICT.has(w.slice(0, -2));
    return w.includes("'") ? n >= 5 : DICT.has(w);
  })
  .filter(([w]) => syllables(w) >= 2)
  // Youngest reader first. A list fills from the words this site has shown
  // a class of nine-year-olds before it reaches for one it has only ever
  // shown a class of fifteen-year-olds, and a pattern with few
  // two-syllable words in English -- zz, olt -- still fills rather than
  // coming out half empty.
  .sort((a, b) =>
    Math.min(9, GRADE.get(a[0]) ?? 99) - Math.min(9, GRADE.get(b[0]) ?? 99) ||
    b[1] - a[1] || a[0].length - b[0].length || a[0].localeCompare(b[0]));

/**
 * Made-up multisyllabic words, for real-or-made-up.
 *
 * The switch used to grow the real words and leave the made-up ones short,
 * so a child could score full marks on that page by circling M for anything
 * under six letters without reading a word of it. These are built by
 * swapping one consonant in a real word, never inside the pattern the
 * lesson teaches, and are kept only if the result is in no dictionary and
 * in nothing this site has written.
 */
const SWAP = { b: "d", c: "p", d: "g", f: "m", g: "b", k: "t", l: "r",
  m: "n", n: "m", p: "t", r: "l", s: "z", t: "p", v: "b", z: "s" };
const readable = (w) => {
  for (let i = 0; i + 3 <= w.length; i++) if (!TRI.has(w.slice(i, i + 3))) return false;
  return true;
};
function fakes(words, carries) {
  const out = [];
  for (const w of words) {
    if (out.length >= FAKES) break;
    if (w.includes("'")) continue;
    // Interior consonants only. Swapping the last letter is what produced
    // conclusioh and agaih -- spellings English never writes, which a child
    // can reject without decoding them, which is the whole failure this is
    // meant to fix.
    for (let i = 1; i < w.length - 1; i++) {
      const c = w[i];
      if (!SWAP[c] || "aeiouy".includes(w[i - 1]) === false && "aeiouy".includes(w[i + 1]) === false) continue;
      const cand = w.slice(0, i) + SWAP[c] + w.slice(i + 1);
      if (!carries(cand)) continue;
      if (DICT.has(cand) || FREQ.has(cand)) continue;
      if (out.includes(cand) || syllables(cand) !== syllables(w)) continue;
      if (!readable(cand)) continue;
      out.push(cand);
      break;
    }
  }
  return out;
}

// Everything below runs only when this is the script being run. The checker
// imports the rules above to test the committed file against them, and a
// checker that rewrote the file it was checking would always pass.
if (import.meta.main) {
    /**
   * The same mining, one syllable at a time.
   *
   * A lesson with the switch off spends just as many words as one with it
   * on, and a young skill ships ten. So the 2nd and 3rd grade spelling
   * tests both set cake, bike, home, cute — the same ten the child had just
   * read, twice. These are the words that widen that.
   */
  const ONES = [...FREQ.entries()]
    .filter(([w]) => w.length >= 3 && w.length <= 7 && !w.includes("'"))
    .filter(([w]) => DICT.has(w))
    .filter(([w]) => syllables(w) === 1)
    .sort((a, b) =>
      Math.min(9, GRADE.get(a[0]) ?? 99) - Math.min(9, GRADE.get(b[0]) ?? 99) ||
      b[1] - a[1] || a[0].length - b[0].length || a[0].localeCompare(b[0]));

  const bank = {};
  const thin = [];
  const empty = [];
  for (const [key, patterns] of KEYS) {
    if (!patterns.length) { empty.push(key); continue; }
    const skill = key.split("|")[0];
    // A longer sibling swallows the shorter one: on the ai page, ay words are
    // fine but a word carrying both belongs to neither list cleanly.
    const sibs = (SPLITS[skill] || []).filter(
      (x) => !patterns.includes(x) &&
        patterns.some((a) => alts(x).some((b) => alts(a).some((c) => b.length > c.length && b.includes(c)))),
    );
    const place = Object.fromEntries(patterns.map((q) => [q, placeOf(`${skill}|${q}`, q)]));
    const carries = (w) =>
      saysTheSound(skill, w, patterns) &&
      (SOUND_BLIND.has(skill) || saysItsSound(skill, patterns, w)) &&
      demonstrates(skill, w, patterns) &&
      patterns.some((q) => hits(q, w, place[q], `${skill}|${q}`));
  // An apostrophe word belongs only to a lesson about apostrophes. Allowing
  // it everywhere put clinton's on a cl-blend list, and a possessive proper
  // noun is not a blend word.
  const apos = patterns.some((q) => q.includes("'"));
    const offPattern = (w) =>
      sibs.some((L) => hits(L, w, placeOf(`${skill}|${L}`, L), `${skill}|${L}`));
    const pick = (from) => {
      const got = [];
      const had = new Set();
      for (const [w] of from) {
        if (got.length >= TARGET) break;
        // The spare list and the site's vocabulary overlap, and carrying
        // was printed twice on one sheet before this looked.
        if (had.has(w)) continue;
        had.add(w);
        if (!carries(w) || offPattern(w)) continue;
        if (!apos && w.includes("'")) continue;
        if (HEART.has(w)) continue;
        got.push(w);
      }
      return got;
    };
    // The site's own vocabulary first, always, and these only once it is
    // spent: a word a class has met here beats one it has not.
    const spare = (EXTRA[skill] || []).map((w) => String(w).toLowerCase());
    const sparePool = spare.filter((w) => syllables(w) >= 2).map((w) => [w, 0]);
    const spareOnes = spare.filter((w) => syllables(w) === 1).map((w) => [w, 0]);
    const words = pick(POOL.concat(sparePool));
    /**
     * Sentences for the partner read, when the switch is on.
     *
     * The hand-written ones are short and single-syllable, because they
     * were written for the single-syllable lesson: "Jill will toss the
     * ball." Turning the switch on left a class reading two-syllable words
     * all lesson and then reading that out to a partner. These carry at
     * least two of the pattern's longer words and are long enough to be
     * worth reading aloud, and every one of them is a sentence a person
     * wrote for this age group.
     */
    const ms = new Set(words.map((w) => w.toLowerCase()));
    // A sentence opening on a bare pronoun is about something the previous
    // sentence named, so on its own it reads as a fragment of somebody
    // else's paragraph. Those are kept, but only to fill up.
    const LEANS = /^(It|He|She|They|That|This|These|Those|Then|But|And|So|Her|His|Their)\b/;
    const standalone = [];
    const rest = [];
    const seenSent = new Set();
    for (const [q, g] of SENTS) {
      // Written for a class of twelve-year-olds at the oldest. The
      // grade 9 to 12 mysteries are full of sentences that are perfectly
      // on pattern and about appellate courts.
      if (g != null && g > 6) continue;
      const hit = new Set((q.toLowerCase().match(/[a-z']{3,}/g) || []).filter((w) => ms.has(w)));
      if (hit.size < 2) continue;
      const k = q.toLowerCase();
      if (seenSent.has(k)) continue;
      seenSent.add(k);
      (LEANS.test(q) ? rest : standalone).push(q);
      if (standalone.length >= 6) break;
    }
    const sent = standalone.concat(rest).slice(0, 6);
    // Nothing goes in a bank that cannot be printed in front of a class.
    // The real lists are screened on the whole word and the made-up list on
    // any part of one, because a generator swapping interior consonants will
    // walk into a word nobody chose: this bank was shipping whoresome,
    // accurape and turdulence as made-up words, and sex in the x lesson's
    // single-syllable list, all four of them on the live lesson page.
    bank[key] = {
      real: words.filter((w) => !unsafeRealWord(w)),
      one: pick(ONES.concat(spareOnes)).filter((w) => !unsafeRealWord(w)),
      fake: fakes(words, carries).filter((w) => !unsafeWord(w)),
      sent,
    };
    if (words.length < TARGET) thin.push(`${key} (${words.length})`);
  }

  writeFileSync(
    "scripts/reading-multisyllabic.json",
    JSON.stringify({
      _note:
        "Multisyllabic words for every skill and every part of a split skill, so the ten words a day, real-or-made-up, the maze, both spelling tests and the word games can each have their own and a child never meets the same word twice in one lesson. Mined from the words this site already puts in front of children, then held to four rules. Generated by scripts/build-multisyllabic.mjs; do not hand-edit. scripts/check-multisyllabic.mjs re-derives it and fails on drift.",
      target: TARGET,
      words: bank,
    }, null, 1) + "\n",
  );

  console.log(`${Object.keys(bank).length} lists, ${Object.values(bank).reduce((n, b) => n + b.real.length, 0)} multisyllabic, ${Object.values(bank).reduce((n, b) => n + b.one.length, 0)} single-syllable and ${Object.values(bank).reduce((n, b) => n + b.fake.length, 0)} made-up words, ${Object.values(bank).reduce((n, b) => n + b.sent.length, 0)} sentences`);
console.log(`${Object.values(bank).filter((b) => b.sent.length < 3).length} lists have fewer than three sentences`);
  console.log(`pool: ${POOL.length} multisyllabic words, out of ${FREQ.size} in the content`);
  if (thin.length) console.log(`under ${TARGET}: ${thin.length}\n  ${thin.join("\n  ")}`);
  if (empty.length) console.log(`no pattern recorded, left out: ${empty.join(", ")}`);

}
