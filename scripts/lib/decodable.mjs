/**
 * Is this word legal for a reader who has got as far as lesson N?
 *
 * Lifted out of check-passages.mjs so more than one checker can ask the
 * question. It used to live there alone, and the file already carried a
 * note about what happens when a table like this gets copied instead of
 * shared: the copy went stale and placed Vowel teams 3 at the wrong level.
 * The Read, Think & Draw sheets need exactly these rules, so they import
 * them rather than grow a second opinion about what "decodable" means.
 *
 * Exports:
 *   SK        every lesson, in teaching order: [id, name, level, words]
 *   pos       lesson id -> its index in that order
 *   levelOf   lesson id -> its level number
 *   HEART     every heart word, at any level
 *   isWord    is this a real English word (plurals, suffixes, contractions)
 *   legalAt   may a reader at index p, in lesson sid, decode this word
 *   heartTooSoon  the level that introduces a heart word the lesson lacks
 *   lastOf    the index of the last lesson of a named level
 */
import { readFileSync } from "node:fs";
import { SCOPE } from "./sequence.mjs";
import { EXTRA_LESSONS, EXTRA_SCOPE } from "./extra-lessons.mjs";

const R = "content-reading-materials/og-packs/";
global.window = global;
new Function(readFileSync(R + "og-concepts.js", "utf8"))();
new Function(readFileSync(R + "og-pack-data.js", "utf8"))();
const s = readFileSync("content-reading-materials/science-of-reading/lesson-builder.html", "utf8");
const i = s.indexOf("const SK = [");
const SKF = eval(s.slice(i + "const SK = ".length, s.indexOf("\n    ];", i) + "\n    ]".length));
const SK = SKF.concat(EXTRA_LESSONS).map((r) => [r[0], r[1], r[2], r[6] || []]);
const COVER = { "1-01":1,"1-05":1,"1-07":1,"1-08":1,"1-09":1,"1-12":1,"2-01":1,"2-02":1,"2-03":1,"2-04":1,"2-05":1 };
global.OG_CONCEPTS.filter((c) => !COVER[c.id] && global.OG_PACKS[c.id]).forEach((c) =>
  SK.push(["og" + c.id, c.name, "Level " + c.level, []]));
// The scope table lives in lib/sequence.mjs. It used to be copied here,
// and a copy goes stale: it still placed Vowel teams 3 at level 4 after
// the sequence had moved it to level 3.

SK.sort((a, b) => (SCOPE[a[0]] || a[0].slice(2)).localeCompare(SCOPE[b[0]] || b[0].slice(2)));
const pos = Object.fromEntries(SK.map((r, n) => [r[0], n]));

const DICT = readFileSync("/usr/share/dict/words", "utf8").split("\n").map((w) => w.trim());
const WORDS = new Set(DICT.filter((w) => w && w === w.toLowerCase()));
const compound = (w, g) => {
  let i = w.indexOf(g);
  while (i > 0) {
    const a = w.slice(0, i + 1), b = w.slice(i + 1);
    if (a.length > 1 && b.length > 1 && WORDS.has(a) && WORDS.has(b)) return true;
    i = w.indexOf(g, i + 1);
  }
  return false;
};
const V = "aeiou";
// The same table the sequence check uses, plus the two gates a ladder needs
// that a word bank does not: silent e, and the short vowels a short-a
// lesson has not taught.
const G = [
  ["x", "og1-06", (w) => /x/.test(w)],
  ["ck", "og1-04", (w) => /ck/.test(w)],
  ["sh", "dig", (w) => /sh/.test(w) && !compound(w, "sh")],
  ["ch", "dig", (w) => /ch/.test(w)],
  ["th", "dig", (w) => /th/.test(w) && !compound(w, "th")],
  ["wh", "dig", (w) => /^wh/.test(w)],
  ["ff/ll/ss/zz", "floss", (w) => /(ff|ll|ss|zz)/.test(w)],
  ["a blend", "blends", (w) => /^(bl|cl|fl|gl|pl|sl|br|cr|dr|fr|gr|pr|tr|sc|sk|sm|sn|sp|st|sw|tw|str|spl|spr|scr|shr|thr)/.test(w) || /(nd|nt|mp|lt|lk|ft|sk|st|sp)$/.test(w)],
  ["ng/nk", "ng-nk", (w) => /(ng|nk)$/.test(w)],
  ["tch", "ck-tch", (w) => /tch/.test(w)],
  ["ar/or", "ar-or", (w) => new RegExp("(ar|or)(?![" + V + "])").test(w)],
  ["ai/ay", "ai-ay", (w) => /ai|ay/.test(w)],
  ["ee/ea", "ee-ea", (w) => /(ee|ea)/.test(w) && !/qu(ee|ea)/.test(w)],
  ["oa/ow", "oa-ow", (w) => /(oa|ow)/.test(w)],
  ["kn/wr/gh/igh", "og2-07", (w) => /^(kn|wr)/.test(w) || /gh/.test(w)],
  ["oo/ou", "og2-08", (w) => /(oo|ou)/.test(w) && !/qu(oo|ou)/.test(w)],
  ["dge", "og3-02", (w) => /dge/.test(w)],
  ["oi/oy/au/aw", "og3-04", (w) => /(oi|oy)/.test(w) || new RegExp("(au|aw)(?![" + V + "])").test(w)],
  ["consonant-le", "og3-08", (w) => new RegExp("[^" + V + "]le$").test(w)],
  ["tion/sion", "og3-11", (w) => /(tion|sion)$/.test(w)],
  ["ue/ei/ew/eigh/ui", "og4-06", (w) => /(ue|ei|ew|eigh|ui)/.test(w) && !/[qg](ue|ui)/.test(w) && !/eing/.test(w)
    && !(/ew/.test(w) && !/(ei|eigh|ue|ui)/.test(w) && compound(w, "ew"))],
  ["ph", "og5-01", (w) => /ph/.test(w) && !compound(w, "ph")],
  ["rh/mn/pn/ps", "og5-03", (w) => /^(rh|pn|ps|mn)/.test(w) || /mn$/.test(w)],
  ["que", "og5-05", (w) => /que$/.test(w)],
  ["augh/ough", "og5-09", (w) => /(augh|ough)/.test(w)],
  ["short i/o/u/e", "cvc-mix", (w) => /[ioue]/.test(w)],
  ["silent e", "vce", (w) => new RegExp("^[^" + V + "]*[" + V + "][^" + V + "]e$").test(w)],
];
const HEART = new Set("the a is was of to what they said you your are were there their who does been come some one two here where would could should have give live love done my by i he she we me be go no so do into put push pull full very every from or for want water again any many friend and but not had has his her him them then this that with as at it in on up all got get can will did see".split(" "));
JSON.parse(readFileSync("scripts/reading-sight-words.json", "utf8")).lists.flat()
  .forEach((w) => HEART.add(String(w).toLowerCase()));
(global.OG_LEVELS || []).forEach((l) => (l.heart || []).forEach((w) => HEART.add(String(w).toLowerCase())));

// A heart word only counts once it has been taught. HEART above is the whole
// cumulative set, so on its own it lets a Level 5 sight word stand in a Level
// 1 text: the decodability loop below short-circuits on HEART before it ever
// reaches the sequence table. ALWAYS is what a child has from the first day;
// every other heart word carries the level that introduces it.
//
// This found sixteen second-grade passages leaning on a word the lesson had
// not reached, among them "thought" in a Level 3 text and "says" in five,
// which a child at that point reads as /sayz/.
const ALWAYS = new Set("the a is was of to what they said you your are were there their who does been come some one two here where would could should have give live love done my by i he she we me be go no so do into put push pull full very every from or for want water again any many friend and but not had has his her him them then this that with as at it in on up all got get can will did see".split(" "));
JSON.parse(readFileSync("scripts/reading-sight-words.json", "utf8")).lists.flat()
  .forEach((w) => ALWAYS.add(String(w).toLowerCase()));
const heartLevel = new Map();
(global.OG_LEVELS || []).forEach((l) => (l.heart || []).forEach((w) => {
  const k = String(w).toLowerCase(), n = Number(l.level);
  if (!heartLevel.has(k) || heartLevel.get(k) > n) heartLevel.set(k, n);
}));
const levelOf = Object.fromEntries(SK.map((r) => [r[0], Number(String(r[2]).replace("Level ", "")) || 9]));
/** The level that introduces this heart word, if the lesson has not met it. */
const heartTooSoon = (w, sid, gradeFloorLevel) => {
  const lw = String(w).toLowerCase();
  if (ALWAYS.has(lw) || !heartLevel.has(lw)) return null;
  const intro = heartLevel.get(lw);
  const have = Math.max(levelOf[sid] || 9, gradeFloorLevel);
  return intro > have ? intro : null;
};

const CONTRACT = /^([a-z]+)('d|'ll|'re|'s|'ve|'m|n't)$/;
const isWord = (w) => {
  const x = String(w).toLowerCase().replace(/'s$/, "");
  if (WORDS.has(x) || HEART.has(x)) return true;
  const k = String(w).toLowerCase().match(CONTRACT);
  if (k) {
    const stem = k[2] === "n't" && k[1] === "wo" ? "will"
      : k[2] === "n't" && k[1] === "ca" ? "can"
      : k[2] === "n't" && k[1] === "sha" ? "shall" : k[1];
    if (WORDS.has(stem) || HEART.has(stem)) return true;
  }
  const stems = [];
  if (/ies$/.test(x)) stems.push(x.replace(/ies$/, "y"));
  if (/e?s$/.test(x)) stems.push(x.replace(/es$/, ""), x.replace(/s$/, ""));
  if (/(ed|ing|er|est|en|y|ly)$/.test(x)) {
    const t = x.replace(/(ed|ing|er|est|en|y|ly)$/, "");
    stems.push(t, t + "e");
    if (/([bcdfghjklmnpqrstvwxz])\1$/.test(t)) stems.push(t.slice(0, -1));
  }
  return stems.some((t) => t.length > 1 && WORDS.has(t));
};
const legalAt = (w, p, sid) => {
  const lw = String(w).toLowerCase();
  if (HEART.has(lw)) return true;
  for (const [name, owner, test] of G) {
    if (sid === "og4-05" && /ue|ei|ew|ui/.test(name)) continue;
    if (pos[owner] > p && test(lw)) return false;
  }
  return true;
};

/** The index of the last lesson carrying this level label, e.g. "Level 3". */
export const lastOf = (prefix) => {
  let best = -1;
  SK.forEach((r, n) => { if (String(r[2]) === prefix) best = Math.max(best, n); });
  return best;
};

export { SK, pos, levelOf, HEART, ALWAYS, isWord, legalAt, heartTooSoon, G, compound, WORDS };
