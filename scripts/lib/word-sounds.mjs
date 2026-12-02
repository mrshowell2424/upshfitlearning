/**
 * What a spelling says in a word, read off the pronouncing dictionary.
 *
 * WHY THIS IS ITS OWN FILE. Two builders need it now. The sound-spelling
 * mapping needs the boxes, so a child writes one grapheme per sound. The
 * multisyllabic bank needs one box out of them -- whether the ea in a word
 * says the ea the lesson teaches -- because matching letters alone put
 * already and great on the long e sheet and power on the long o sheet.
 *
 * It lived in build-sound-mapping.mjs, which cannot be imported: that file
 * writes its JSON the moment it loads. Moved here whole, so there is one
 * reading of a word and not two that drift.
 */
import { readFileSync } from "node:fs";
import { units } from "./syllable-split.mjs";
import { badPair, spells } from "./grapheme-sounds.mjs";

const PA = JSON.parse(readFileSync("scripts/lib/pa-sounds.json", "utf8"));
const SOUNDS = PA.words;
/** Every reading the dictionary gives, including the words `words` drops. */
const READINGS = PA.readings || {};

/*
 * THE SOUNDS, COUNTED THE WAY A MAPPING BOX COUNTS THEM.
 *
 * The pronouncing dictionary splits a vowel-r into two: car is K AA R. On a
 * sound-spelling mat ar is one box, because it is one spelling saying one
 * thing, which is how 95% Group's own cards treat it. So an R that follows a
 * vowel is folded into it before the count. ER is already one in the
 * dictionary, which is why bird never needed this.
 */
const CMU_VOWEL = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)$/;
/** One reading, with each vowel-r folded into a single sound. */
function fold(raw) {
  const out = [];
  for (const p of raw) {
    const prev = out[out.length - 1];
    if (p === "R" && prev && CMU_VOWEL.test(prev)) out[out.length - 1] = prev + "R";
    else out.push(p);
  }
  return out;
}

export function say(w) {
  return SOUNDS[w] ? fold(SOUNDS[w].split(" ")) : null;
}

/**
 * Every reading of a word, folded, including the ones `say` cannot give.
 *
 * `words` holds only the words the dictionary reads a single way, so say()
 * is null for between, below, grocery and piano -- words whose second
 * reading is the only one that shows what the lesson teaches. between is
 * B IH T W IY N in speech and B IY T W IY N when it is read carefully, and
 * it is the careful one a child is being taught to say.
 */
export function readingsOf(w) {
  const all = READINGS[w] || (SOUNDS[w] ? [SOUNDS[w]] : []);
  return all.map((r) => fold(String(r).split(" ")));
}

/*
 * THE GRAPHEMES, with three things the unit reader does differently.
 *
 * It keeps a doubled consonant as two units, because for chopping a word in
 * half that is what matters -- pass splits pas|s nowhere, but rab|bit does.
 * For mapping, ss is one spelling of one sound and belongs in one box.
 *
 * It also glues a vowel to a following ng or nk, for the same chopping
 * reason: ring comes back as r + ing. On a mat the i and the ng are two
 * sounds in two boxes.
 */
function graphemes(word) {
  const raw = units(word).map((u) => ({ s: u.s, vce: !!u.vce }));
  const out = [];
  for (const u of raw) {
    const m = /^([aeiou])(ng|nk)$/.exec(u.s);
    if (m) { out.push({ s: m[1] }, { s: m[2] }); continue; }
    const prev = out[out.length - 1];
    if (prev && prev.s === u.s && /^[bcdfglmnprstvz]$/.test(u.s)) { prev.s += u.s; continue; }
    out.push(u);
  }
  return out;
}

/**
 * A word as the graphemes a child writes in the boxes.
 *
 * Returns null where the word cannot be mapped honestly: no pronunciation on
 * file, or a box count that does not match the number of sounds.
 */
const BOX_CACHE = new Map();
export function boxesFor(word) {
  const w = String(word).toLowerCase();
  if (BOX_CACHE.has(w)) return BOX_CACHE.get(w);
  const got = boxesOf(w);
  BOX_CACHE.set(w, got);
  return got;
}

function boxesOf(w) {
  if (!/^[a-z]+$/.test(w)) return null;
  const sounds = say(w);
  if (!sounds) return null;

  let parts = graphemes(w);
  // c + a + ke becomes c + a_e + k, which is how a teacher writes a split
  // spelling and how the child will see it on every other sheet.
  const last = parts[parts.length - 1];
  if (last && last.vce && last.s.length === 2) {
    const vowel = [...parts].reverse().find((p) => /^[aeiou]+$/.test(p.s));
    if (!vowel) return null;
    vowel.s += "_e";
    last.s = last.s[0];
    last.vce = false;
  }
  if (parts.some((p) => p.vce)) return null;

  const boxes = parts.map((p) => p.s);
  /*
   * A LONE e ON THE END IS ONLY A SOUND IN he, me, we AND she.
   *
   * Anywhere else it is silent, and a box for it tells a child it says
   * something. The consonant-le words are the trap, because they pass a
   * count: "table" is T EY B AH L, five sounds, and t-a-b-l-e is five
   * letters, so one box each looked right. It is not -- the schwa in
   * consonant-le has no letter at all, so that mapping pairs the schwa with
   * the l and hands the /l/ to the e. Ten rows across four lessons said that,
   * including circle as c, ir, c, l, e.
   *
   * The test is whether the e is the only vowel in the word, which is what
   * makes it the vowel of he rather than the silent one of table.
   */
  if (boxes[boxes.length - 1] === "e" && /[aeiou]/.test(w.slice(0, -1))) return null;
  // The proof: one box per sound, counted by the dictionary rather than by
  // the spelling.
  if (boxes.length !== sounds.length) return null;
  // And the boxes still have to spell the word, with the split e put back.
  const spelled = boxes.join("").replace(/_e/, "") + (boxes.some((b) => b.includes("_e")) ? "e" : "");
  if (spelled !== w) return null;
  /*
   * LAST, AND THE ONE THE COUNT CANNOT SEE: every box has to be a real
   * spelling of the sound beside it.
   *
   * A count and a spelling are both blind to which sound sits in which box,
   * so two wrongs cancel and the row passes. flexed is six boxes and six
   * sounds and spells itself, and is still wrong in every box after the x.
   * See lib/grapheme-sounds.mjs for the table and for what it leaves out.
   */
  if (badPair(boxes, sounds)) return null;
  return boxes;
}



/**
 * The boxes a word reads as, with the split spelling put back together and
 * none of the strict reader's gates. cake comes back c + a_e + k, the same
 * as it does for a mapping sheet; table comes back t + a + b + le, which
 * the mapping sheet refuses and the aligner can still use.
 */
export function boxesOfWord(w) {
  const parts = graphemes(w);
  const last = parts[parts.length - 1];
  if (last && last.vce && last.s.length === 2) {
    const vowel = [...parts].reverse().find((p) => /^[aeiou]+$/.test(p.s));
    if (vowel) { vowel.s += "_e"; last.s = last.s[0]; last.vce = false; }
  }
  if (parts.some((p) => p.vce)) return null;
  return parts.map((p) => p.s);
}

/**
 * The sound one spelling makes in one word, or null when it cannot be told.
 *
 * Null is the common answer and it means "no opinion", never "wrong". Two
 * words in three come back null -- a third of them are not in the
 * dictionary at all, and of the rest many have a box count the sounds do
 * not match, which is what a schwa or a consonant-le does to a word. A
 * caller has to treat null as unknown and fall back on something else,
 * because treating it as a failure would throw away most of the language.
 */
export function soundOf(word, grapheme) {
  const w = String(word).toLowerCase();
  const boxes = boxesFor(w);
  if (!boxes) return null;
  const sounds = say(w);
  if (!sounds || sounds.length !== boxes.length) return null;
  const i = boxes.indexOf(grapheme);
  return i < 0 ? null : sounds[i];
}

/**
 * The same question, asked of words the strict reader cannot map.
 *
 * boxesFor wants one box per sound, which is right for a mapping sheet: a
 * child writes one grapheme in each box and there is nowhere to put a
 * letter that says nothing. It is too strict for the only question the
 * word bank asks, which is what one spelling says. Two words in three came
 * back with no answer -- paragraph, reading, single, building, figure --
 * and a list with no answer keeps whatever the letters matched, which is
 * how the soft g sheet filled up with morning and nothing.
 *
 * So this lines the boxes up against the sounds and lets a box be silent:
 * the e of figure, the b of building, the gh of though. Every box that is
 * not silent still has to be a real spelling of the sound it takes, and
 * the number that fall silent is forced, because every sound must be
 * spoken by exactly one box.
 *
 * Where more than one lining-up is possible and they disagree about the
 * spelling in question, the answer is null. Ambiguity is not an answer.
 */
export function soundOfLoose(word, grapheme) {
  const w = String(word).toLowerCase();
  if (!/^[a-z]+$/.test(w)) return null;
  const boxes = boxesOfWord(w);
  if (!boxes || boxes.length > 24) return null;
  const t = boxes.indexOf(grapheme);
  if (t < 0) return null;

  const readings = READINGS[w] || (SOUNDS[w] ? [SOUNDS[w]] : []);
  if (!readings.length) return null;

  // Every reading that can be lined up has to give the same answer. read is
  // said two ways and the ea differs, so it has none.
  //
  // A reading that cannot be lined up at all is passed over rather than
  // allowed to veto. The sound table is deliberately tight -- it does not
  // let a say /e/ -- so the second reading of paragraph, P EH R AH G R AE F,
  // fits nothing, and treating that as a disagreement threw the word away
  // over a vowel three letters from the one being asked about.
  // Each reading is tried both ways round the vowel-r fold. The fold is
  // right when the reader gives ar as one box, as it does in car, and
  // wrong when it gives a and r as two, as it does in paragraph -- where
  // folding left seven sounds against eight boxes and no clear answer.
  let answer = null;
  for (const r of readings) {
    const raw = r.split(" ");
    if (raw.length > 24) continue;
    const tries = [raw];
    const folded = fold(raw);
    if (folded.length !== raw.length) tries.push(folded);
    for (const sounds of tries) {
      const got = soundAt(boxes, sounds, t);
      if (got === null) continue;
      if (answer === null) answer = got;
      else if (answer !== got) return null;
    }
  }
  return answer;
}

/**
 * The sound box t takes, lining the boxes up against one reading.
 *
 * A box may fall silent -- the e of figure, the b of building -- and how
 * many fall silent is forced, because every sound must be spoken by
 * exactly one box. Where more than one lining-up is possible and they
 * disagree about box t, there is no answer.
 */
function soundAt(boxes, sounds, t) {
  const n = boxes.length, m = sounds.length;
  const reach = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  reach[0][0] = 1;
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= m; j++) {
      if (!reach[i][j]) continue;
      reach[i + 1][j] = 1;
      if (j < m && spells(boxes[i], sounds[j])) reach[i + 1][j + 1] = 1;
    }
  const rest = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  rest[n][m] = 1;
  for (let i = n - 1; i >= 0; i--)
    for (let j = m; j >= 0; j--) {
      let ok = rest[i + 1][j];
      if (!ok && j < m && spells(boxes[i], sounds[j])) ok = rest[i + 1][j + 1];
      rest[i][j] = ok ? 1 : 0;
    }
  if (!rest[0][0]) return null;

  const got = new Set();
  for (let j = 0; j <= m; j++) {
    if (!reach[t][j]) continue;
    if (rest[t + 1][j]) return null;
    if (j < m && spells(boxes[t], sounds[j]) && rest[t + 1][j + 1]) got.add(sounds[j]);
  }
  return got.size === 1 ? [...got][0] : null;
}
