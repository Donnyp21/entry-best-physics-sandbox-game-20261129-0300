// SPANSMITH — levels: cliff statics + anchor joints per challenge, and
// scripted demo bridges (used by ?shot= scenes and the "watch a demo"
// button) so a good bridge exists without the player building one.

import { addBeam, addPoint, addStatic } from './physics.js';
import { DECK_Y, MATERIALS, VALLEY_FLOOR_Y } from './config.js';

// Every challenge shares this ground shape: two plateaus, a gap, a valley
// floor far below so a collapse is visible and debris can land.
export function buildTerrain(w, level) {
  const [gs, ge] = level.gap;
  // Left plateau top + face, right plateau top + face, valley floor.
  addStatic(w, -50, DECK_Y, gs, DECK_Y);
  addStatic(w, gs, DECK_Y, gs, VALLEY_FLOOR_Y);
  addStatic(w, ge, DECK_Y, ge, VALLEY_FLOOR_Y);
  addStatic(w, ge, DECK_Y, 1330, DECK_Y);
  addStatic(w, -50, VALLEY_FLOOR_Y, 1330, VALLEY_FLOOR_Y);
  // Anchor joints: deck edge, cliff faces, and two set back on each plateau.
  const anchors = [];
  const put = (x, y) => {
    anchors.push(addPoint(w, x, y, { pinned: true, r: 5, group: 'anchor', kind: 'anchor' }));
  };
  put(gs - 80, DECK_Y); put(gs - 40, DECK_Y); put(gs, DECK_Y);
  put(ge, DECK_Y); put(ge + 40, DECK_Y); put(ge + 80, DECK_Y);
  put(gs, DECK_Y + 50); put(ge, DECK_Y + 50);
  put(gs, DECK_Y + 100); put(ge, DECK_Y + 100);
  put(gs, DECK_Y + 140); put(ge, DECK_Y + 140);
  return anchors;
}

// A flat sandbox floor + a gantry rail to hang things from (free play).
export function buildFreeplayTerrain(w) {
  addStatic(w, -50, 640, 1330, 640);
  addStatic(w, -50, VALLEY_FLOOR_Y, 1330, VALLEY_FLOOR_Y);
  const anchors = [];
  for (let x = 120; x <= 1160; x += 130) {
    anchors.push(addPoint(w, x, 96, { pinned: true, r: 5, group: 'anchor', kind: 'anchor' }));
  }
  return anchors;
}

// --- Demo bridges -------------------------------------------------------
// A deck truss: the roadway chord sits ON the deck line (so the truck's
// wheels roll a clear road), the lower chord hangs `top` px below it, and
// diagonals + verticals triangulate between them. A truss above the deck
// would put verticals in the wheel's path — the classic beginner mistake.
// Returns the list of beam indices it added.
export function demoTruss(w, level, { top = 60, steelEvery = 0, weak = false } = {}) {
  const [gs, ge] = level.gap;
  const beams = [];
  const step = 60;
  const joints = (y) => {
    const row = [];
    for (let x = gs; x <= ge; x += step) {
      row.push(addPoint(w, x, y, { r: 2, group: 'build', kind: 'joint' }));
    }
    return row;
  };
  const road = joints(DECK_Y); // the roadway the truck drives on
  const lower = joints(DECK_Y + top); // the chord hanging below it
  // Chord beams.
  for (let i = 0; i < road.length - 1; i++) {
    const mat = steelEvery && i % steelEvery === 0 ? 'steel' : 'wood';
    beams.push(addBeam(w, road[i], road[i + 1], mat));
    beams.push(addBeam(w, lower[i], lower[i + 1], 'wood'));
  }
  // Diagonals (single, alternating: a Warren truss) + verticals.
  for (let i = 0; i < road.length - 1; i++) {
    if (weak && i % 2 === 1) continue; // the "weak" bridge skips half its bracing
    if (i % 2 === 0) beams.push(addBeam(w, road[i], lower[i + 1], 'wood'));
    else beams.push(addBeam(w, lower[i], road[i + 1], 'wood'));
    beams.push(addBeam(w, road[i], lower[i], 'wood'));
  }
  // Tie the truss ends to the cliff anchors (deck-edge joints + below).
  const anchorAt = (x, y) => {
    for (let i = 0; i < w.points.length; i++) {
      const p = w.points[i];
      if (p.pinned && Math.abs(p.x - x) < 2 && Math.abs(p.y - y) < 2) return i;
    }
    return -1;
  };
  const aL = anchorAt(gs, DECK_Y); const aR = anchorAt(ge, DECK_Y);
  const aLd = anchorAt(gs, DECK_Y + 50); const aRd = anchorAt(ge, DECK_Y + 50);
  const aL2 = anchorAt(gs, DECK_Y + 100); const aR2 = anchorAt(ge, DECK_Y + 100);
  if (aL >= 0) beams.push(addBeam(w, aL, road[0], 'steel'));
  if (aR >= 0) beams.push(addBeam(w, aR, road[road.length - 1], 'steel'));
  if (aLd >= 0) beams.push(addBeam(w, aLd, lower[0], 'wood'));
  if (aRd >= 0) beams.push(addBeam(w, aRd, lower[lower.length - 1], 'wood'));
  if (aL2 >= 0) beams.push(addBeam(w, aL2, lower[0], 'rope'));
  if (aR2 >= 0) beams.push(addBeam(w, aR2, lower[lower.length - 1], 'rope'));
  return beams;
}

// Cost of a beam list, in credits (matches the build-mode pricing).
export function demoCost(w, beams) {
  let cost = 0;
  for (const bi of beams) {
    const b = w.beams[bi];
    const pa = w.points[b.a]; const pb = w.points[b.b];
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    cost += len * MATERIALS[b.mat].cost;
  }
  return Math.round(cost);
}
