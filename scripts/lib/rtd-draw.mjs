/**
 * The six-step drawings for a Read, Think & Draw sheet.
 *
 * A panel is not a picture of the thing. It is the thing part-built: step 4
 * shows what you have after four strokes, with the three strokes before it in
 * grey and the fourth in black, so a child copying it always knows which line
 * is the one to draw now. That grey-under-black is the whole teaching move,
 * and it is why these are built here rather than dropped in as forty finished
 * pictures.
 *
 * A subject is six PARTS, in drawing order. Rendering step n draws parts
 * 1..n and blackens part n. Most subjects do not spell out their own parts:
 * they name an archetype -- a quadruped is a body, a head, a muzzle, ears,
 * legs and a face whatever animal it is -- and pass the handful of numbers
 * that make it a pig rather than a goat. Forty-odd subjects share sixteen
 * skeletons, which is what keeps them looking like one set.
 *
 * Coordinates are a 100x100 box. No subject may use fewer than six parts:
 * a blank step is a child sitting and waiting.
 */

/* ---------------------------------------------------------------- shapes */

export const E = {
  ellipse: (cx, cy, rx, ry) => ({ t: "ellipse", cx, cy, rx, ry }),
  circle: (cx, cy, r) => ({ t: "ellipse", cx, cy, rx: r, ry: r }),
  rect: (x, y, w, h, rx = 0) => ({ t: "rect", x, y, w, h, rx }),
  line: (x1, y1, x2, y2) => ({ t: "line", x1, y1, x2, y2 }),
  poly: (pts) => ({ t: "poly", pts }),
  // Closed. An ear, a beak or a fin is a filled-in outline; drawn as an
  // open polyline it comes out as an M with a gap where the chin should be.
  shut: (pts) => ({ t: "shut", pts }),
  path: (d) => ({ t: "path", d }),
  dot: (cx, cy, r = 2.4) => ({ t: "dot", cx, cy, r }),
};

const n = (v) => Math.round(v * 100) / 100;

function el(e, color, w) {
  const s = `fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
  switch (e.t) {
    case "ellipse":
      return `<ellipse cx="${n(e.cx)}" cy="${n(e.cy)}" rx="${n(e.rx)}" ry="${n(e.ry)}" ${s}/>`;
    case "rect":
      return `<rect x="${n(e.x)}" y="${n(e.y)}" width="${n(e.w)}" height="${n(e.h)}" rx="${n(e.rx)}" ${s}/>`;
    case "line":
      return `<line x1="${n(e.x1)}" y1="${n(e.y1)}" x2="${n(e.x2)}" y2="${n(e.y2)}" ${s}/>`;
    case "poly":
      return `<polyline points="${e.pts.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" ${s}/>`;
    case "shut":
      return `<polygon points="${e.pts.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" ${s}/>`;
    case "path":
      return `<path d="${e.d}" ${s}/>`;
    case "dot":
      return `<circle cx="${n(e.cx)}" cy="${n(e.cy)}" r="${n(e.r)}" fill="${color}"/>`;
    default:
      throw new Error("unknown shape " + e.t);
  }
}

export const GREY = "#B4B4B4";
export const INK = "#111111";

/** One panel: parts 1..i drawn, part i blackened. */
export function panel(parts, i, size = 100) {
  const body = parts
    .slice(0, i + 1)
    .map((part, k) =>
      part.map((e) => el(e, k === i ? INK : GREY, k === i ? 2.2 : 1.8)).join(""),
    )
    .join("");
  // xmlns is required. Inline in an HTML page the browser infers it, but the
  // lesson builder serves these as data: URIs in an <img>, and there the SVG
  // is parsed as a standalone document: without the namespace every panel
  // renders as a broken-image icon.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="100%" height="100%" aria-hidden="true">${body}</svg>`;
}

/** All six panels for a subject. */
export function panels(subject) {
  const parts = buildParts(subject);
  if (parts.length !== 6) {
    throw new Error(`${subject}: ${parts.length} parts, need exactly 6`);
  }
  return parts.map((_, i) => panel(parts, i));
}

/* ------------------------------------------------------------ archetypes */

const { ellipse, circle, rect, line, poly, shut, path, dot } = E;

/** Body, head, muzzle, ears, legs, face. Pig, dog, goat, sheep, ram, fox. */
const quadruped = (o = {}) => {
  const bx = o.bx ?? 42, by = o.by ?? 56, brx = o.brx ?? 26, bry = o.bry ?? 17;
  const hx = o.hx ?? 74, hy = o.hy ?? 42, hr = o.hr ?? 14;
  const legY = by + bry - 1, legLen = o.legLen ?? 18;
  const legs = [-14, -4, 10, 19].map((d) =>
    line(bx + d, legY, bx + d, legY + legLen),
  );
  return [
    [ellipse(bx, by, brx, bry)],
    [circle(hx, hy, hr)],
    o.muzzle === "none"
      ? [ellipse(hx + hr - 3, hy + 5, 6, 4.5)]
      : [ellipse(hx + hr - 4, hy + 4, o.mrx ?? 7, o.mry ?? 5)],
    o.ears === "round"
      ? [circle(hx - 9, hy - hr + 2, 4.5), circle(hx + 9, hy - hr + 2, 4.5)]
      : o.ears === "horn"
        ? [path(`M ${hx - 7} ${hy - hr + 3} q -13 -6 -9 -13 q 3 -5 7 1`),
           path(`M ${hx + 7} ${hy - hr + 3} q 13 -6 9 -13 q -3 -5 -7 1`)]
        : o.ears === "long"
          ? [ellipse(hx - 8, hy - hr - 2, 3.5, 8), ellipse(hx + 8, hy - hr - 2, 3.5, 8)]
          // Set wide on the head. Tucked in close the two triangles read as
          // one bowtie sitting between the ears rather than as the ears.
          : [shut([[hx - 9, hy - hr + 2], [hx - 12, hy - hr - 13], [hx - 3, hy - hr - 1]]),
             shut([[hx + 9, hy - hr + 2], [hx + 12, hy - hr - 13], [hx + 3, hy - hr - 1]])],
    legs,
    [
      dot(hx + 2, hy - 3),
      ...(o.tail === "curl"
        ? [path(`M ${bx - brx} ${by - 4} q -7 -4 -4 -9 q 3 -4 6 0`)]
        : o.tail === "bush"
          ? [ellipse(bx - brx - 6, by - 4, 8, 5)]
          : [line(bx - brx, by - 6, bx - brx - 9, by - 13)]),
      ...(o.wool ? [path(`M ${bx - 18} ${by - bry} q 6 -7 12 0 q 6 -7 12 0 q 6 -7 11 1`)] : []),
      ...(o.beard ? [line(hx + 4, hy + hr - 1, hx + 4, hy + hr + 7)] : []),
      // A curved cone standing on the muzzle drawn in part 3, not a triangle
      // measured off the head circle. Pinned to the head it stood on the back
      // of the skull with its point through the right ear, and a straight
      // triangle out at the nose read as a fin. Curving the front edge and
      // tapering the back is what makes it a horn; starting it inside the
      // muzzle ellipse is what keeps it on the nose. The 3px offsets hold it
      // clear of the ear at hx + 9, which is the only thing it can collide
      // with up there.
      ...(o.noseHorn
        ? [path(`M ${hx + hr - 3} ${hy + 3} q 2 -13 9 -18 q 0 11 -3 20 Z`)]
        : []),
    ],
  ];
};

/** Body, head, beak, wing, legs, eye. Hen, duck, bird, chick. */
const birdArch = (o = {}) => {
  const bx = o.bx ?? 42, by = o.by ?? 56, brx = o.brx ?? 24, bry = o.bry ?? 17;
  const hx = o.hx ?? 70, hy = o.hy ?? 36, hr = o.hr ?? 12;
  return [
    [ellipse(bx, by, brx, bry)],
    [circle(hx, hy, hr)],
    [shut(o.beak === "flat"
      ? [[hx + hr - 2, hy - 2], [hx + hr + 13, hy + 1], [hx + hr - 2, hy + 6]]
      : [[hx + hr - 3, hy - 3], [hx + hr + 10, hy + 2], [hx + hr - 3, hy + 5]])],
    [ellipse(bx + 2, by, 11, 7)],
    [line(bx - 4, by + bry, bx - 6, by + bry + 12),
     line(bx + 8, by + bry, bx + 10, by + bry + 12)],
    [
      dot(hx - 2, hy - 3),
      ...(o.comb
        ? [path(`M ${hx - 7} ${hy - hr} q 3 -6 6 0 q 3 -6 6 1`)]
        : o.water
          ? [line(14, 88, 44, 88), line(54, 88, 86, 88)]
          : [line(bx - 10, by + bry + 12, bx + 2, by + bry + 12)]),
    ],
  ];
};

/** Body, tail, dorsal, lower fin, eye, gills. Fish, shark, whale. */
const fishArch = (o = {}) => {
  const cx = o.cx ?? 52, cy = o.cy ?? 50, rx = o.rx ?? 28, ry = o.ry ?? 17;
  return [
    [ellipse(cx, cy, rx, ry)],
    o.flukes
      ? [path(`M ${cx - rx + 1} ${cy} q -12 -3 -18 -11 q 10 3 18 5 q 8 -2 18 -5 q -6 8 -18 11`)]
      : [shut([[cx - rx + 1, cy], [cx - rx - 16, cy - 13], [cx - rx - 16, cy + 13]])],
    [shut([[cx - 7, cy - ry + 1], [cx + 1, cy - ry - 15], [cx + 12, cy - ry + 2]])],
    o.lower === "none"
      ? [path(`M ${cx + 8} ${cy + ry - 2} q 6 7 13 4`)]
      : [shut([[cx - 2, cy + ry - 1], [cx + 5, cy + ry + 11], [cx + 12, cy + ry - 3]])],
    [dot(cx + rx - 11, cy - 4),
     ...(o.spout ? [path(`M ${cx + 4} ${cy - ry - 2} q -3 -12 4 -16`)] : []),
     ...(o.beak ? [path(`M ${cx + rx - 3} ${cy - 2} q 12 3 16 6 q -8 2 -15 4`)] : [])],
    o.gills
      ? [path(`M ${cx + rx - 18} ${cy - 9} q -5 9 0 18`), path(`M ${cx + rx - 13} ${cy - 8} q -4 8 0 16`)]
      : o.smile
        ? [path(`M ${cx + rx - 14} ${cy + 5} q 8 5 15 1`)]
        : [path(`M ${cx + rx - 6} ${cy + 2} q 5 4 9 1`), circle(cx + rx - 16, cy, 7)],
  ];
};

/** Body, wheels, window, second window, door, hubs. Car, van, bus, truck. */
const wheeled = (o = {}) => {
  const y = o.y ?? 58, h = o.h ?? 22, x = o.x ?? 12, w = o.w ?? 76;
  const shape = o.shape === "box"
    ? [rect(x, y - h, w, h, 3)]
    : [poly([[x, y], [x, y - h + 6], [x + 20, y - h + 6], [x + 30, y - h - 6],
             [x + 56, y - h - 6], [x + w - 6, y - h + 6], [x + w, y - h + 10], [x + w, y], [x, y]])];
  const wy = y + 7, wr = o.wr ?? 8;
  return [
    shape,
    [circle(x + 18, wy, wr), circle(x + w - 18, wy, wr)],
    [rect(x + 24, y - h + 1, 16, 11, 2)],
    [rect(x + 44, y - h + 1, 16, 11, 2), ...(o.rows ? [rect(x + 8, y - h + 4, 12, 9, 2)] : [])],
    [line(x + 42, y - h + 13, x + 42, y - 2)],
    [circle(x + 18, wy, wr - 4.5), circle(x + w - 18, wy, wr - 4.5)],
  ];
};

/** Rim, sides, base, handle, second handle, surface lines. Pot, mug, tub, cup. */
const vesselCup = (o = {}) => {
  const cx = o.cx ?? 48, top = o.top ?? 36, rx = o.rx ?? 22, h = o.h ?? 34;
  const brx = o.brx ?? rx - 4;
  return [
    [ellipse(cx, top, rx, 6)],
    [line(cx - rx, top, cx - brx, top + h), line(cx + rx, top, cx + brx, top + h)],
    [path(`M ${cx - brx} ${top + h} q ${brx} 9 ${brx * 2} 0`)],
    o.handles === "two"
      ? [path(`M ${cx - rx} ${top + 6} q -11 6 -2 15`)]
      : [path(`M ${cx + rx - 1} ${top + 7} q 13 7 1 17`)],
    o.handles === "two"
      ? [path(`M ${cx + rx} ${top + 6} q 11 6 2 15`)]
      : [ellipse(cx, top, rx - 5, 4)],
    o.zig
      ? [poly([[cx - rx + 2, top + 12], [cx - 11, top + 19], [cx - 1, top + 12],
               [cx + 9, top + 19], [cx + rx - 2, top + 12]])]
      : [line(cx - brx + 3, top + h - 9, cx + brx - 3, top + h - 9)],
  ];
};

/** Walls, roof, door, cross-brace, windows, loft. Barn, house. */
const building = (o = {}) => {
  const x = o.x ?? 20, y = o.y ?? 44, w = o.w ?? 60, h = o.h ?? 36;
  return [
    [rect(x, y, w, h)],
    o.roof === "gambrel"
      ? [poly([[x - 4, y], [x + 12, y - 13], [x + w / 2, y - 22], [x + w - 12, y - 13], [x + w + 4, y]])]
      : [poly([[x - 4, y], [x + w / 2, y - 20], [x + w + 4, y]])],
    [rect(x + w / 2 - 11, y + h - 22, 22, 22)],
    [line(x + w / 2 - 11, y + h - 22, x + w / 2 + 11, y + h),
     line(x + w / 2 + 11, y + h - 22, x + w / 2 - 11, y + h)],
    [rect(x + 6, y + 6, 10, 9), rect(x + w - 16, y + 6, 10, 9)],
    [rect(x + w / 2 - 6, y - 13, 12, 10)],
  ];
};

/** Hull, mast or cabin, sail or upper deck, ports, flag, water. Boat, ship. */
const boatArch = (o = {}) => {
  const hullY = o.hullY ?? 68;
  const hull = poly([[14, hullY - 12], [86, hullY - 12], [74, hullY], [26, hullY], [14, hullY - 12]]);
  return o.kind === "sail"
    ? [
        [hull],
        [line(50, hullY - 12, 50, 18)],
        [poly([[48, hullY - 16], [48, 22], [30, hullY - 16], [48, hullY - 16]])],
        [poly([[53, hullY - 16], [53, 26], [70, hullY - 16], [53, hullY - 16]])],
        [poly([[50, 18], [64, 22], [50, 26]])],
        [path(`M 10 ${hullY + 6} q 10 -6 20 0 q 10 6 20 0 q 10 -6 20 0 q 10 6 20 0`)],
      ]
    : [
        [hull],
        [rect(34, hullY - 26, 32, 14)],
        [rect(42, hullY - 37, 16, 11)],
        [circle(42, hullY - 19, 3.5), circle(58, hullY - 19, 3.5)],
        [line(50, hullY - 37, 50, hullY - 47), poly([[50, hullY - 47], [64, hullY - 43], [50, hullY - 39]])],
        [path(`M 10 ${hullY + 6} q 10 -6 20 0 q 10 6 20 0 q 10 -6 20 0 q 10 6 20 0`)],
      ];
};

/* ------------------------------------------------- one-off constructions */

const ONEOFF = {
  turtle: () => [
    [path("M 22 62 q 28 -34 56 0")],
    [path("M 22 62 q 28 13 56 0")],
    [circle(84, 54, 9)],
    [path("M 36 50 q 2 14 1 20"), path("M 50 44 q 0 16 0 22"), path("M 64 50 q -2 14 -1 20")],
    [path("M 30 64 q -3 12 6 12"), path("M 52 68 q -2 12 7 11"), path("M 70 66 q 2 12 10 9")],
    [dot(87, 51), path("M 22 62 q -9 3 -11 10")],
  ],
  pumpkin: () => [
    [ellipse(50, 58, 30, 24)],
    [path("M 50 34 q -9 24 0 48")],
    [path("M 36 36 q -7 22 0 44")],
    [path("M 64 36 q 7 22 0 44")],
    [rect(46, 24, 8, 11, 2)],
    [path("M 54 28 q 13 -8 18 2 q -10 3 -18 -2")],
  ],
  bat: () => [
    [circle(50, 40, 15)],
    [shut([[39, 29], [41, 14], [49, 26]]), shut([[61, 29], [59, 14], [51, 26]])],
    [shut([[36, 36], [8, 28], [15, 48], [5, 51], [37, 57]])],
    [shut([[64, 36], [92, 28], [85, 48], [95, 51], [63, 57]])],
    [dot(45, 38), dot(55, 38)],
    [path("M 44 48 q 6 6 12 0"), line(50, 55, 50, 62)],
  ],
  hat: () => [
    [ellipse(50, 66, 34, 8)],
    [line(32, 66, 32, 34), line(68, 66, 68, 34)],
    [path("M 32 34 q 18 -10 36 0")],
    [line(31, 50, 69, 50)],
    [line(31, 56, 69, 56)],
    [rect(46, 50, 8, 6, 1)],
  ],
  jet: () => [
    // Nose right, tail left; wings swept back from the middle.
    [shut([[14, 48], [60, 44], [88, 52], [60, 60], [14, 56]])],
    [shut([[20, 50], [16, 28], [34, 48]])],
    [shut([[44, 48], [26, 24], [40, 24], [58, 47]])],
    [shut([[44, 56], [26, 80], [40, 80], [58, 57]])],
    [path("M 64 48 q 8 1 10 3 q -4 2 -10 2")],
    [line(18, 54, 6, 58), line(18, 56, 6, 62)],
  ],
  bed: () => [
    [rect(22, 56, 58, 10, 2)],
    [rect(16, 36, 7, 32, 2), rect(79, 46, 7, 22, 2)],
    [ellipse(34, 52, 11, 6)],
    [rect(44, 48, 36, 9, 2)],
    [line(46, 62, 78, 62)],
    [line(22, 66, 22, 76), line(79, 66, 79, 76)],
  ],
  fin: () => [
    // A triangle standing on the waterline, not a brim: the base is the
    // water, the body is the shadow under it.
    [shut([[34, 62], [56, 18], [66, 62]])],
    [line(34, 62, 66, 62)],
    [path("M 56 18 q 6 26 10 44")],
    [path("M 8 62 q 10 -7 21 0 q 10 7 21 0 q 10 -7 21 0 q 10 7 21 0")],
    [path("M 30 70 q 22 9 44 0")],
    [line(14, 80, 42, 80), line(56, 80, 86, 80)],
  ],
  lid: () => [
    [ellipse(50, 48, 32, 10)],
    [path("M 18 48 q 32 20 64 0")],
    [ellipse(50, 56, 32, 10)],
    [ellipse(50, 38, 8, 4)],
    [line(46, 38, 46, 32), line(54, 38, 54, 32), path("M 46 32 q 4 -5 8 0")],
    [line(24, 52, 30, 56), line(70, 52, 76, 56)],
  ],
  log: () => [
    [ellipse(26, 52, 9, 18)],
    [line(26, 34, 76, 34), line(26, 70, 76, 70)],
    [path("M 76 34 q 9 18 0 36")],
    [ellipse(26, 52, 5.5, 11)],
    [ellipse(26, 52, 2.5, 5)],
    [line(40, 40, 58, 38), line(44, 62, 64, 60)],
  ],
  bug: () => [
    [circle(50, 56, 22)],
    [circle(50, 30, 10)],
    [line(50, 36, 50, 78)],
    [line(44, 22, 38, 12), line(56, 22, 62, 12)],
    [line(30, 44, 18, 36), line(28, 56, 14, 56), line(30, 68, 18, 78),
     line(70, 44, 82, 36), line(72, 56, 86, 56), line(70, 68, 82, 78)],
    [dot(40, 48, 3.4), dot(60, 48, 3.4), dot(40, 66, 3.4), dot(60, 66, 3.4)],
  ],
  frog: () => [
    [ellipse(50, 60, 28, 20)],
    [circle(38, 36, 10), circle(62, 36, 10)],
    [dot(38, 36, 3.4), dot(62, 36, 3.4)],
    [path("M 38 62 q 12 11 24 0")],
    [path("M 24 72 q -8 10 4 12"), path("M 76 72 q 8 10 -4 12")],
    [shut([[26, 78], [16, 87], [31, 87]]), shut([[74, 78], [84, 87], [69, 87]])],
  ],
  crab: () => [
    [ellipse(50, 56, 26, 17)],
    [line(42, 42, 40, 30), line(58, 42, 60, 30)],
    [circle(40, 27, 4), circle(60, 27, 4)],
    [shut([[26, 50], [11, 41], [20, 35], [27, 44]]), shut([[74, 50], [89, 41], [80, 35], [73, 44]])],
    [line(30, 66, 20, 76), line(40, 72, 34, 82), line(60, 72, 66, 82), line(70, 66, 80, 76)],
    [path("M 42 58 q 8 7 16 0"), dot(42, 50), dot(58, 50)],
  ],
  flag: () => [
    [line(24, 16, 24, 84)],
    [rect(24, 20, 52, 32)],
    [line(24, 31, 76, 31)],
    [line(24, 42, 76, 42)],
    [rect(24, 20, 22, 11)],
    [ellipse(24, 84, 12, 4), circle(24, 17, 3)],
  ],
  drum: () => [
    [ellipse(50, 38, 26, 8)],
    [line(24, 38, 24, 64), line(76, 38, 76, 64)],
    [path("M 24 64 q 26 9 52 0")],
    [ellipse(50, 38, 26, 8), line(24, 44, 76, 44)],
    [poly([[24, 46], [37, 60], [50, 46], [63, 60], [76, 46]])],
    [line(20, 26, 44, 36), circle(19, 25, 3), line(80, 26, 56, 36), circle(81, 25, 3)],
  ],
  moth: () => [
    [ellipse(50, 52, 5, 22)],
    [path("M 46 38 q -30 -16 -26 10 q 2 14 26 6")],
    [path("M 54 38 q 30 -16 26 10 q -2 14 -26 6")],
    [path("M 46 60 q -20 2 -14 16 q 6 10 14 -4"), path("M 54 60 q 20 2 14 16 q -6 10 -14 -4")],
    [line(48, 32, 40, 18), line(52, 32, 60, 18)],
    [circle(32, 44, 5), circle(68, 44, 5), dot(50, 36)],
  ],
  shell: () => [
    [path("M 50 78 q -30 -14 -24 -40")],
    [path("M 26 38 q 10 -22 24 -22 q 14 0 24 22")],
    [path("M 74 38 q 6 26 -24 40")],
    [line(50, 78, 38, 24), line(50, 78, 50, 16)],
    [line(50, 78, 62, 24), line(50, 78, 30, 32), line(50, 78, 70, 32)],
    [rect(44, 76, 12, 8, 2)],
  ],
  snake: () => [
    // One coil, drawn as a double line so the body has width, then the head
    // on the end of it rather than floating beside it.
    [path("M 18 80 q 26 -10 46 -6")],
    [path("M 64 74 q 20 -8 8 -24")],
    [path("M 72 50 q -14 -12 -30 -6")],
    [path("M 18 86 q 28 -10 48 -5 q 16 -6 6 -18 q -12 -14 -30 -8")],
    [circle(36, 38, 8)],
    [dot(34, 35), line(28, 41, 16, 46), poly([[16, 46], [21, 43]]), poly([[16, 46], [21, 49]])],
  ],
  // The last two steps were the weakest drawing in the set. Step 5 put two
  // 6px closed triangles beside the tail: at 2.2 stroke with rounded joins
  // they filled in and read as dark blobs, not bows. Step 6 drew a line out
  // of each crossbar tip into empty space -- nothing a kite has, and a child
  // following it would not know what mark to make. The bows are now proper
  // bow ties straddling the tail, and the last step is the string.
  kite: () => [
    [poly([[50, 8], [74, 36], [50, 64], [26, 36], [50, 8]])],
    [line(50, 8, 50, 64)],
    [line(26, 36, 74, 36)],
    [path("M 50 64 q 12 8 0 16 q -12 8 0 16")],
    [
      shut([[49, 67], [56, 72], [49, 77]]),
      shut([[63, 67], [56, 72], [63, 77]]),
      shut([[37, 83], [44, 88], [37, 93]]),
      shut([[51, 83], [44, 88], [51, 93]]),
    ],
    [path("M 50 64 q -20 14 -44 24")],
  ],
  cake: () => [
    [ellipse(50, 44, 28, 8)],
    [line(22, 44, 22, 70), line(78, 44, 78, 70)],
    [path("M 22 70 q 28 9 56 0")],
    [poly([[22, 50], [33, 60], [44, 50], [56, 60], [67, 50], [78, 58]])],
    [rect(46, 26, 8, 18, 1)],
    [path("M 50 26 q -5 -7 0 -12 q 5 5 0 12")],
  ],
  train: () => [
    [rect(14, 44, 54, 24, 3)],
    [rect(62, 32, 24, 36, 3)],
    [rect(24, 30, 12, 14, 2)],
    [circle(28, 74, 8), circle(50, 74, 8), circle(74, 74, 8)],
    [rect(68, 40, 12, 11, 2)],
    [circle(30, 20, 5), circle(40, 13, 7), circle(52, 9, 5)],
  ],
};

/* ---------------------------------------------------------- the subjects */

const SUBJECTS = {
  ...ONEOFF,
  pig: () => quadruped({ ears: "point", tail: "curl", mrx: 8, mry: 6 }),
  dog: () => quadruped({ ears: "long", tail: "up" }),
  pup: () => quadruped({ ears: "long", tail: "up", brx: 22, hr: 13 }),
  cat: () => quadruped({ ears: "point", tail: "up" }),
  rat: () => quadruped({ ears: "round", tail: "up", brx: 22 }),
  fox: () => quadruped({ ears: "point", tail: "bush" }),
  goat: () => quadruped({ ears: "horn", tail: "up", beard: true }),
  sheep: () => quadruped({ ears: "round", tail: "up", wool: true }),
  ram: () => quadruped({ ears: "horn", tail: "up", wool: true }),
  hen: () => birdArch({ comb: true }),
  duck: () => birdArch({ beak: "flat", water: true }),
  bird: () => birdArch({}),
  fish: () => fishArch({}),
  shark: () => fishArch({ gills: true, lower: "none", ry: 15 }),
  whale: () => fishArch({ spout: true, lower: "none", ry: 20 }),
  car: () => wheeled({}),
  van: () => wheeled({ shape: "box", h: 26, rows: true }),
  bus: () => wheeled({ shape: "box", h: 28, rows: true, w: 80, x: 10 }),
  pot: () => vesselCup({ handles: "two" }),
  mug: () => vesselCup({}),
  ship: () => boatArch({ kind: "ship" }),
  boat: () => boatArch({ kind: "sail" }),
  barn: () => building({ roof: "gambrel" }),
  rhino: () => quadruped({ ears: "round", tail: "up", noseHorn: true, brx: 28 }),
  dolphin: () => fishArch({ beak: true, flukes: true, smile: true, lower: "none", ry: 15 }),
};

export function buildParts(subject) {
  const f = SUBJECTS[subject];
  if (!f) throw new Error(`no drawing for "${subject}"`);
  return f();
}

export const SUBJECT_NAMES = Object.keys(SUBJECTS).sort();
