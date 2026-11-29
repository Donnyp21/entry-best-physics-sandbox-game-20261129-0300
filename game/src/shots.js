// SPANSMITH — staged screenshot scenes for ?shot=<name>: deterministic
// setups (seeded) that put the game at its most readable moment, then raise
// window.__shotReady for the screenshot script. The game itself never
// depends on these; they only arrange a scene and watch for its moment.

import { addBeam, addPoint } from './physics.js';
import { demoTruss } from './levels.js';
import { truckCenterX, truckCenterY, truckUpright } from './vehicle.js';
import { DECK_Y } from './config.js';
import { mulberry32, range } from './rng.js';

function levelStart(g, id, seed) {
  // Reuse the game's own startLevel through the exposed hooks.
  g._startLevel(id);
  g._seedRng = mulberry32(seed);
}

export function setupShot(g, name, seed = 7) {
  g.shotMode = name;
  g.shotT0 = g.time;
  g.shotSeed = seed;
  const rng = mulberry32(seed);

  if (name === 'cover') {
    // Level 2, a proper steel-chorded truss, truck mid-span, beams working.
    levelStart(g, 2, seed);
    demoTruss(g.world, g.level, { top: 40, steelEvery: 1 });
    g.spent = 620;
    g._testCrossing();
  } else if (name === 'build') {
    // Level 1, half a bridge: bottom chord + a few diagonals, ghost preview.
    levelStart(g, 1, seed);
    const beams = demoTruss(g.world, g.level, { steelEvery: 0 });
    // Strip the lower chord and most diagonals: a bridge in progress
    // (roadway chord stays, so the shape still reads as a bridge).
    let kept = 0;
    for (const bi of beams) {
      const b = g.world.beams[bi];
      const pa = g.world.points[b.a]; const pb = g.world.points[b.b];
      const isLowerChord = pa.y > DECK_Y + 10 && pb.y > DECK_Y + 10;
      if (isLowerChord || (kept++ % 2 === 0 && pa.y !== pb.y)) {
        b.broken = true; b.removed = true;
      }
    }
    g.world.beams = g.world.beams.filter((b) => !b.removed);
    g.spent = 210;
    g.tool = 'beam';
    g.material = 'wood';
    // A ghost beam the player is about to place.
    g.ghost = { x1: 520, y1: 560, x2: 580, y2: 500, valid: true, cost: 26, matName: 'Wood' };
  } else if (name === 'collapse') {
    // Level 3, a weak bridge: it WILL snap under the rig, mid-span.
    levelStart(g, 3, seed);
    demoTruss(g.world, g.level, { top: 40, weak: true });
    g.spent = 480;
    g._testCrossing();
    g.shotBreakAt = g.time + 2.2; // guarantee the snap if physics is kind
  } else if (name === 'chaos') {
    // Free play: crate tower, bouncing balls, wrecking ball mid-swing —
    // and a bomb going off at the tower's foot for the money shot.
    g._startFreeplay();
    const w = g.world;
    // Crate tower near x=620.
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3 - row; col++) {
        const x = 600 + col * 30 + row * 15;
        const y = 640 - 14 - row * 29;
        addPoint(w, x, y, { invMass: 0.8, r: 14, group: 'prop', kind: 'crate' });
      }
    }
    // A few balls already in the air.
    for (let i = 0; i < 5; i++) {
      const p = addPoint(w, range(rng, 300, 900), range(rng, 200, 420), {
        invMass: 1, r: 13, group: 'prop', kind: 'ball',
        color: ['#4aa3df', '#e2574c', '#7ec850', '#ffd166', '#9b7ede'][i],
      });
      w.points[p].px = w.points[p].x - range(rng, -2, 2);
    }
    // Swing the wrecking ball across the frame: parked ON its arc
    // (210px from the crane) with a tangential shove, so the rope holds.
    const ball = w.points[g.wreckBall];
    ball.x = 832; ball.y = 238;
    ball.px = ball.x + 5.6; ball.py = ball.y - 5.6;
    g.tool = 'grab';
    g.shotBombAt = g.time + 0.9; // detonate at the tower's foot
    g.shotBombPos = { x: 640, y: 600 };
  }
}

export function checkShot(g) {
  if (!g.shotMode || window.__shotReady) return;
  // Firing the shot freezes the simulation on this exact frame.
  const fire = () => { window.__shotReady = true; g.shotFrozen = true; };
  const t = g.time - (g.shotT0 || 0);
  if (g.shotMode === 'cover') {
    const tr = g.truck;
    if (tr && t > 1.0) {
      const cx = truckCenterX(g.world, tr);
      const [gs, ge] = g.level.gap;
      if (cx > gs + (ge - gs) * 0.35 && cx < gs + (ge - gs) * 0.75) {
        fire();
      }
    }
    if (t > 12) fire(); // fallback: never hang the grader
  } else if (g.shotMode === 'build') {
    if (t > 0.6) fire();
  } else if (g.shotMode === 'collapse') {
    if (g.shotBreakAt && g.time >= g.shotBreakAt && g.brokenCount < 4) {
      // Force the snap: overload four mid-span beams.
      let n = 0;
      for (const b of g.world.beams) {
        if (b.broken || b.unbreakable) continue;
        const pa = g.world.points[b.a];
        if (pa.x > 540 && pa.x < 720 && n++ < 4) b.damage = 1.2;
      }
      g.shotBreakAt = 0;
    }
    const tr = g.truck;
    // Fire as the deck gives way: beams gone and the rig tipping or
    // dropping — the visible moment of failure, before the result panel.
    if ((g.brokenCount >= 3 && tr && (!truckUpright(g.world, tr) || truckCenterY(g.world, tr) > DECK_Y + 10)) || t > 8) {
      fire();
    }
  } else if (g.shotMode === 'chaos') {
    if (g.shotBombAt && g.time >= g.shotBombAt) {
      // Detonate at the tower's foot: radial impulse + flash particles.
      const { x, y } = g.shotBombPos;
      for (const p of g.world.points) {
        if (p.pinned || p.dead) continue;
        const dx = p.x - x; const dy = p.y - y;
        const d = Math.hypot(dx, dy);
        if (d < 240 && d > 1) {
          const imp = 620 * (1 - d / 240);
          p.px -= (dx / d) * imp * (1 / 60);
          p.py -= (dy / d) * imp * (1 / 60);
        }
      }
      g.burst(x, y, '#ff8a3d', 26, 320);
      g.burst(x, y, '#ffd166', 18, 220);
      g.shake = 12;
      g.shotBombAt = 0;
    }
    const scattered = g.world.points.filter(
      (p) => p.kind === 'crate' && (Math.abs(p.x - 620) > 60 || Math.abs(p.y - 600) > 60),
    ).length;
    if (scattered >= 2 || t > 4) fire();
  }
}
