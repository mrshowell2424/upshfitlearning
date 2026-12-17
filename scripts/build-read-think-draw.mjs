/**
 * Read, Think & Draw: one decodable sheet per lesson, in two sizes.
 *
 * Every lesson in the teaching sequence gets two printable pages -- one
 * built on one-syllable words and one on multisyllabic words -- so a class
 * reading the same pattern can be given the same page at two weights.
 *
 * A sheet is: the practice words, a short passage a child can actually
 * decode at that point in the sequence, two questions, a six-step guide to
 * drawing the thing the passage is about, and a box to draw it in.
 *
 * The drawings are SVG, built from the shared archetypes in lib/rtd-draw.mjs,
 * so they print at any size and all look like one set. The content is
 * authored in reading-read-think-draw.json; nothing here invents words.
 *
 *   bun run scripts/build-read-think-draw.mjs
 *
 * Writes content-reading-materials/Read Think Draw L<level>-<id> <name>.dc.html
 * and scripts/reading-read-think-draw-index.json for the seed step.
 */
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from "node:fs";
import { panels } from "./lib/rtd-draw.mjs";
import { SK, levelOf } from "./lib/decodable.mjs";

const OUT = "content-reading-materials";
const CONTENT = JSON.parse(readFileSync("scripts/reading-read-think-draw.json", "utf8"));

// The palette the workbook pages already use. Kept here as names so a
// change lands on every sheet at once.
const NAVY = "#2C4F74", GOLD = "#B08A2E", SUN = "#D8A846", INK = "#24303D";
const RULE = "#E4DED4", CREAM = "#FAF7F2", MUTED = "#6B7480";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
  .replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const NAME = Object.fromEntries(SK.map((r) => [r[0], r[1]]));

/** The six drawing steps, as a row of numbered boxes. */
const steps = (subject) => panels(subject).map((svg, i) => `
      <div style="flex:1;border:3px solid ${RULE};border-radius:16px;padding:8px;position:relative;aspect-ratio:1">
        <div style="position:absolute;top:6px;left:9px;font-size:17px;font-weight:700;color:${GOLD}">${i + 1}</div>
        ${svg}
      </div>`).join("");

/** One printable page. */
function sheet(id, kind, d, level) {
  const badge = kind === "multi" ? `${d.subject.length > 7 ? "" : ""}2+` : "1";
  const sizeWord = kind === "multi" ? "TWO SYLLABLES OR MORE" : "ONE SYLLABLE";
  // The kicker wraps rather than truncating, and the two short segments are
  // held together so it breaks at a separator instead of mid-phrase. Left to
  // itself the longest label broke as "... OR, ER, IR, UR \u00B7 TWO / SYLLABLES
  // OR MORE". The lesson name is deliberately NOT held: it is the one segment
  // that could outrun the line on its own, and a break inside it beats a spill
  // off the edge of a page that gets printed.
  const nb = (t) => `<span style="white-space:nowrap">${t}</span>`;
  // A lesson name that only restates a syllable COUNT is dropped from the
  // kicker, because the kicker's own last segment states the count for this
  // sheet. Left in, the two either repeated each other or flatly disagreed:
  // og1-02 printed "OPEN SYLLABLE (ONE SYLLABLE) - TWO SYLLABLES OR MORE", and
  // r-multi printed "R-CONTROLLED IN TWO-SYLLABLE WORDS - ONE SYLLABLE".
  //
  // Narrow on purpose. Plenty of lessons are NAMED for a syllable pattern --
  // "Two syllables VC/CV", "Open syllable V/CV", "Final stable syllables",
  // "Closed syllable exceptions" -- and those say what is being taught, not how
  // long the words are. Only a parenthetical count, or a trailing "in
  // N-syllable words", goes. The SK table itself is untouched: the lesson
  // builder and every checker still see the full name.
  const lessonName = (NAME[id] || id)
    .replace(/\s*\((?:one|single|two|multi)[- ]?syllabl\w*\)/i, "")
    .replace(/\s+in\s+(?:one|single|two|multi)[- ]?syllabl\w*\s+words\b/i, "");
  const label = `${nb(`LEVEL ${level}`)} &middot; ${esc(lessonName).toUpperCase()} &middot; ${nb(sizeWord)}`;
  const words = d.words.map((w) => `
        <div style="border:3px solid ${RULE};border-radius:14px;padding:9px 0;text-align:center;font-size:30px;font-weight:600;flex:1">${esc(w)}</div>`).join("");
  const lines = d.passage.map((p) => `<div style="margin-bottom:10px">${esc(p)}</div>`).join("");
  const qs = d.questions.map((q, i) => `
      <div style="margin-top:${i ? 16 : 10}px">
        <div style="font-size:24px;font-weight:600">${i + 1}. ${esc(q)}</div>
        <div style="border-bottom:3px solid ${RULE};height:34px;margin-top:4px"></div>
        <div style="border-bottom:3px solid ${RULE};height:34px"></div>
      </div>`).join("");

  return `<section data-label="${esc(id)} &middot; read think draw &middot; ${kind}" data-screen-label="RTD" data-speaker-notes="${esc(d.title)}. Read it three times, answer both questions, then draw the ${esc(d.subject)} by following the six steps." style="background:#FFFFFF;color:${INK};display:flex;flex-direction:column;padding:50px 60px 46px">

  <div style="display:flex;align-items:center;gap:20px;border-bottom:5px solid ${RULE};padding-bottom:16px">
    <div style="min-width:104px;height:80px;padding:0 14px;border-radius:20px;background:${NAVY};color:${CREAM};font-size:34px;font-weight:700;display:flex;align-items:center;justify-content:center;flex:none">${badge}</div>
    <div style="flex:1;min-width:0">
      <div style="font-size:19px;font-weight:700;letter-spacing:0.15em;color:${GOLD};line-height:1.3">${label}</div>
      <div style="font-size:36px;font-weight:700;line-height:1.14;margin-top:3px">Read, Think &amp; Draw: ${esc(d.title)}</div>
    </div>
  </div>

  <div style="display:flex;gap:16px;margin-top:12px;font-size:21px;font-weight:600;color:${MUTED}">
    <div style="flex:1;border-bottom:3px solid ${RULE};padding-bottom:5px">Name</div>
    <div style="flex:0 0 220px;border-bottom:3px solid ${RULE};padding-bottom:5px">Date</div>
  </div>

  <div style="margin-top:14px">
    <div style="font-size:19px;font-weight:700;letter-spacing:0.12em;color:${MUTED}">PRACTICE WORDS</div>
    <div style="display:flex;gap:12px;margin-top:7px">${words}
    </div>
  </div>

  <div style="background:${NAVY};color:${CREAM};border-radius:20px;padding:16px 24px;margin-top:14px">
    <div style="display:flex;align-items:baseline;justify-content:space-between">
      <div style="font-size:19px;font-weight:700;letter-spacing:0.12em;color:${SUN}">1 &middot; READ IT</div>
      <div style="font-size:18px;font-weight:600;color:${SUN}">read it 3 times &nbsp; &#9734; &#9734; &#9734;</div>
    </div>
    <div style="font-size:27px;font-weight:500;line-height:1.42;margin-top:8px">${lines}</div>
  </div>

  <div style="margin-top:14px">
    <div style="font-size:19px;font-weight:700;letter-spacing:0.12em;color:${MUTED}">2 &middot; THINK ABOUT IT</div>${qs}
  </div>

  <div style="margin-top:16px">
    <div style="font-size:19px;font-weight:700;letter-spacing:0.12em;color:${MUTED}">3 &middot; DRAW THE ${esc(d.subject).toUpperCase()} &mdash; ONE STEP AT A TIME</div>
    <div style="display:flex;gap:10px;margin-top:8px">${steps(d.subject)}
    </div>
  </div>

  <div style="margin-top:14px;flex:1;display:flex;flex-direction:column">
    <div style="font-size:19px;font-weight:700;letter-spacing:0.12em;color:${MUTED}">MY DRAWING</div>
    <div style="flex:1;border:4px dashed ${RULE};border-radius:22px;margin-top:7px;min-height:150px"></div>
  </div>
</section>`;
}

const page = (body) => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
<style>
  html, body { margin: 0; padding: 0; background: #111; font-family: 'Poppins', system-ui, sans-serif; }
  a { color: ${NAVY}; }
  a:hover { color: ${GOLD}; }
</style>
</helmet>
<x-import component-from-global-scope="deck-stage" from="./deck-stage.js" width="1080" height="1440" hint-size="100%,100%">

${body}

</x-import>
</x-dc>
</body>
</html>
`;

// A rebuild owns its own output: drop last run's sheets so a renamed lesson
// cannot leave an orphan behind for the seed to pick up.
const MINE = /^Read Think Draw /;
for (const f of readdirSync(OUT)) if (MINE.test(f) && f.endsWith(".dc.html")) unlinkSync(`${OUT}/${f}`);

const index = [];
let n = 0;
for (const [id, both] of Object.entries(CONTENT.lessons)) {
  const level = levelOf[id] || 9;
  for (const kind of ["one", "multi"]) {
    const d = both[kind];
    if (!d) continue;
    const slug = `Read Think Draw L${level}-${id} ${kind}.dc.html`;
    writeFileSync(`${OUT}/${slug}`, page(sheet(id, kind, d, level)));
    index.push({ id, kind, level, file: slug, title: d.title, subject: d.subject });
    n++;
  }
}
writeFileSync("scripts/reading-read-think-draw-index.json",
  JSON.stringify({ _note: "Written by build-read-think-draw.mjs. Do not edit.", sheets: index }, null, 1) + "\n");

// The same content, shaped for the lesson builder, with the drawings already
// rendered. The seed step injects this verbatim: it has no business importing
// the drawing library and re-deriving SVG that is settled here. Only the
// subjects actually used are included, so an unused archetype costs nothing.
const used = [...new Set(index.map((s) => s.subject))].sort();
writeFileSync("scripts/reading-read-think-draw-page.json",
  JSON.stringify({
    _note: "Written by build-read-think-draw.mjs for the lesson builder. Do not edit.",
    lessons: CONTENT.lessons,
    // Data URIs, not raw SVG. The lesson builder's template engine escapes
    // every {{ }} binding and has no raw-HTML escape hatch, so markup cannot
    // be interpolated into a sheet -- but an <img src> is just a string.
    draw: Object.fromEntries(used.map((s) => [
      s, panels(s).map((svg) => "data:image/svg+xml;base64," + Buffer.from(svg, "utf8").toString("base64")),
    ])),
  }) + "\n");
console.log(`page data: ${used.length} drawings, ${Object.keys(CONTENT.lessons).length} lessons`);

const lessons = Object.keys(CONTENT.lessons).length;
console.log(`${n} sheets across ${lessons} lessons -> ${OUT}/`);
const missing = SK.map((r) => r[0]).filter((k) => !CONTENT.lessons[k]);
if (missing.length) console.log(`no sheet yet for ${missing.length}: ${missing.join(", ")}`);
