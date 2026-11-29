// SPANSMITH — game state, screens, the fixed-timestep loop, win/lose
// detection, budget/undo bookkeeping, and every button action.

import { createWorld, addPoint, addBeam, addRope, stepWorld, beamNear } from './physics.js';
import { DECK_Y, LEVELS, MATERIALS, VIEW } from './config.js';
import { buildTerrain, buildFreeplayTerrain, demoTruss, demoCost } from './levels.js';
import { buildTruck, driveTruck, truckSpeed, truckCenterX, truckCenterY, truckUpright, truckFallen } from './vehicle.js';
import { sfx, setMuted } from './audio.js';
import { attachInput } from './input.js';
import { setupShot, checkShot } from './shots.js';

const DT = 1 / 60;

export function createGame(canvas) {
  const g = {
    canvas,
    screen: 'title',
    world: createWorld(),
    level: null,
    truck: null,
    spent: 0,
    material: 'wood',
    tool: 'beam',
    particles: [],
    shake: 0,
    time: 0,
    testTime: 0,
    brokenCount: 0,
    history: [],
    ghost: null,
    grabbed: null,
    mouse: { x: 0, y: 0, down: false, dragging: false, dragStart: null },
    toast: null, toastUntil: 0,
    result: null,
    showHelp: false,
    muted: false,
    buttons: [],
    windGust: 0,
    windOn: false,
    gravityScale: 1,
    shotMode: null,
    shotSeed: 7,
    wreckBall: -1,
    craneAnchor: -1,
  };

  // --- helpers -----------------------------------------------------------
  function toast(msg, dur = 2.5) {
    g.toast = msg;
    g.toastUntil = g.time + dur;
  }
  g.toastMsg = toast;

  function burst(x, y, color, n, speed = 120) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      g.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: 0.7 + Math.random() * 0.6, maxLife: 1.3,
        color, size: 2 + Math.random() * 3,
      });
    }
  }
  g.burst = burst;

  function beamRefundCost(beam) {
    const pa = g.world.points[beam.a]; const pb = g.world.points[beam.b];
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    return Math.ceil(len * MATERIALS[beam.mat].cost);
  }

  function removeTruck() {
    const t = g.truck;
    if (!t) return;
    for (const i of t.all) g.world.points[i].dead = true;
    for (const b of g.world.beams) {
      if (t.all.includes(b.a) || t.all.includes(b.b)) b.broken = true;
    }
    g.truck = null;
  }

  // --- screens -----------------------------------------------------------
  function toMenu() {
    g.world = createWorld();
    g.level = LEVELS[1];
    buildTerrain(g.world, g.level);
    demoTruss(g.world, g.level, { steelEvery: 3 });
    g.truck = null;
    g.spent = 0;
    g.result = null;
    g.screen = 'title';
    g.tool = 'beam';
  }

  function startLevel(id) {
    const level = LEVELS[id - 1];
    g.world = createWorld();
    g.level = level;
    buildTerrain(g.world, level);
    g.truck = null;
    g.spent = 0;
    g.brokenCount = 0;
    g.history = [];
    g.result = null;
    g.particles = [];
    g.screen = 'build';
    g.tool = 'beam';
    g.material = 'wood';
    g.gravityScale = 1;
    g.windOn = false;
    toast(`${level.name} — ${level.blurb}`, 4);
  }

  function startFreeplay() {
    g.world = createWorld();
    g.level = null;
    buildFreeplayTerrain(g.world);
    // Crane + wrecking ball.
    g.craneAnchor = addPoint(g.world, 980, 90, { pinned: true, r: 5, group: 'anchor', kind: 'anchor' });
    g.wreckBall = addPoint(g.world, 980, 300, { invMass: 0.35, r: 26, group: 'prop', kind: 'wreckball', craneX: 980, craneY: 90 });
    addRope(g.world, g.craneAnchor, g.wreckBall);
    g.truck = null;
    g.spent = 0;
    g.brokenCount = 0;
    g.history = [];
    g.result = null;
    g.particles = [];
    g.screen = 'freeplay';
    g.tool = 'grab';
    g.gravityScale = 1;
    g.windOn = false;
    toast('Free play — drag the wrecking ball, drop crates, bomb things', 4);
  }

  function testCrossing() {
    if (g.screen !== 'build' || !g.level) return;
    const spec = g.level.truck;
    const y = DECK_Y - 13;
    g.truck = buildTruck(g.world, spec, 150, y);
    g.truck.driving = true;
    g.testTime = 0;
    g.brokenAtStart = g.brokenCount;
    g.screen = 'test';
    sfx.click();
  }

  function backToBuild() {
    if (g.screen !== 'test') return;
    removeTruck();
    // Broken player beams are cleared and refunded, so a failed test
    // never soft-locks the budget.
    let refund = 0;
    for (const b of g.world.beams) {
      if (!b.broken || b.unbreakable) continue;
      const pa = g.world.points[b.a]; const pb = g.world.points[b.b];
      if (pa.group === 'truck' || pb.group === 'truck') continue;
      refund += beamRefundCost(b);
      b.removed = true;
    }
    g.world.beams = g.world.beams.filter((b) => !b.removed);
    g.spent = Math.max(0, g.spent - refund);
    if (refund > 0) toast(`Salvaged ${refund} credits from the wreckage`);
    g.screen = 'build';
    g.result = null;
  }

  function finishTest(won) {
    const t = g.truck;
    const broken = g.brokenCount - (g.brokenAtStart || 0);
    const bestX = t ? Math.round(t.maxX - t.startX) : 0;
    let stars = 0;
    if (won) {
      stars = 1;
      if (broken === 0) stars = 2;
      if (broken === 0 && g.spent <= g.level.par) stars = 3;
      sfx.win();
      burst(640, 300, '#ffd166', 40, 220);
      burst(640, 300, '#7ec850', 30, 180);
    } else {
      sfx.lose();
    }
    if (t) t.driving = false;
    g.result = {
      won, stars, broken,
      spent: g.spent, budget: g.level.budget, bestX,
      nextId: won && g.level.id < LEVELS.length ? g.level.id + 1 : null,
    };
    g.screen = 'result';
  }

  // --- build actions -----------------------------------------------------
  function addBeamFromGhost(gh) {
    const w = g.world;
    const mkJoint = (x, y, joint) => {
      if (joint >= 0) return { idx: joint, created: false };
      const idx = addPoint(w, x, y, { r: 2, group: 'build', kind: 'joint' });
      return { idx, created: true };
    };
    const a = mkJoint(gh.x1, gh.y1, gh.startJoint);
    const b = mkJoint(gh.x2, gh.y2, gh.endJoint);
    const bi = addBeam(w, a.idx, b.idx, g.material);
    g.spent += gh.cost;
    g.history.push({ beam: bi, joints: [a, b].filter((j) => j.created).map((j) => j.idx), cost: gh.cost });
    sfx.place();
  }

  function eraseAt(x, y) {
    const bi = beamNear(g.world, x, y, 14);
    if (bi < 0) return;
    const b = g.world.beams[bi];
    const pa = g.world.points[b.a]; const pb = g.world.points[b.b];
    if (pa.group === 'truck' || pb.group === 'truck') return;
    const refund = beamRefundCost(b);
    b.broken = true;
    b.removed = true;
    g.world.beams = g.world.beams.filter((bb) => !bb.removed);
    g.world.ropes = g.world.ropes.filter((r) => !r.removed);
    g.spent = Math.max(0, g.spent - refund);
    burst(x, y, '#cfd6e4', 6, 80);
    sfx.erase();
  }

  function undo() {
    const last = g.history.pop();
    if (!last) { toast('Nothing to undo'); return; }
    if (last.demo) {
      for (const bi of last.demo) {
        const b = g.world.beams[bi];
        if (b) { b.broken = true; b.removed = true; }
      }
      g.world.beams = g.world.beams.filter((bb) => !bb.removed);
      g.spent = Math.max(0, g.spent - last.cost);
      sfx.erase();
      return;
    }
    const b = g.world.beams[last.beam];
    if (b && !b.broken) {
      b.broken = true;
      b.removed = true;
      g.world.beams = g.world.beams.filter((bb) => !bb.removed);
      g.spent = Math.max(0, g.spent - last.cost);
    }
    // Remove joints the beam created, if nothing else uses them now.
    for (const ji of last.joints) {
      const used = g.world.beams.some((bb) => !bb.broken && (bb.a === ji || bb.b === ji));
      if (!used) g.world.points[ji].dead = true;
    }
    sfx.erase();
  }

  function clearBuild() {
    let refund = 0;
    for (const b of g.world.beams) {
      if (b.broken || b.unbreakable) continue;
      const pa = g.world.points[b.a]; const pb = g.world.points[b.b];
      if (pa.group === 'truck' || pb.group === 'truck') continue;
      refund += beamRefundCost(b);
      b.broken = true; b.removed = true;
    }
    g.world.beams = g.world.beams.filter((bb) => !bb.removed);
    g.world.ropes = g.world.ropes.filter((r) => !r.removed);
    for (const p of g.world.points) {
      if (p.group === 'build' && p.kind === 'joint') p.dead = true;
    }
    g.spent = 0;
    g.history = [];
    toast(refund > 0 ? `Cleared — ${refund} credits refunded` : 'Cleared');
  }

  function demoBridge() {
    if (!g.level) return;
    const beams = demoTruss(g.world, g.level, { steelEvery: 3 });
    const cost = demoCost(g.world, beams);
    if (g.spent + cost > g.level.budget) {
      // Roll the demo back: it does not fit the budget.
      for (const bi of beams) { g.world.beams[bi].broken = true; g.world.beams[bi].removed = true; }
      g.world.beams = g.world.beams.filter((b) => !b.removed);
      toast(`Demo bridge costs ${cost} — over budget`);
      return;
    }
    g.spent += cost;
    g.history.push({ beam: -1, joints: [], cost, demo: beams });
    toast(`Demo bridge built (${cost} credits) — improve it or test it!`, 3.5);
    sfx.place();
  }

  // --- free-play actions -------------------------------------------------
  function spawnAt(kind, x, y) {
    const w = g.world;
    const props = w.points.filter((p) => !p.dead && (p.kind === 'ball' || p.kind === 'crate'));
    if (props.length >= 40) {
      props[0].dead = true;
    }
    if (kind === 'ball') {
      const colors = ['#4aa3df', '#e2574c', '#7ec850', '#ffd166', '#9b7ede'];
      addPoint(w, x, y, {
        invMass: 1, r: 12 + Math.random() * 6, group: 'prop', kind: 'ball',
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    } else {
      addPoint(w, x, y, { invMass: 0.8, r: 14, group: 'prop', kind: 'crate' });
    }
    sfx.click();
  }

  function bombAt(x, y) {
    const w = g.world;
    for (const p of w.points) {
      if (p.pinned || p.dead) continue;
      const dx = p.x - x; const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 240 && d > 1) {
        const imp = 620 * (1 - d / 240);
        p.px -= (dx / d) * imp * DT;
        p.py -= (dy / d) * imp * DT;
      }
    }
    burst(x, y, '#ff8a3d', 26, 320);
    burst(x, y, '#ffd166', 18, 220);
    g.shake = 14;
    sfx.bomb();
  }

  function swingWreck() {
    const p = g.world.points[g.wreckBall];
    if (!p) return;
    p.px -= 7; // a hard shove to the right; the rope does the rest
    p.py -= 2;
    sfx.click();
  }

  // --- button dispatch ---------------------------------------------------
  function onButton(id) {
    if (id === 'mute') { g.muted = !g.muted; setMuted(g.muted); return; }
    if (id === 'menu') { toMenu(); return; }
    if (id === 'close-help') { g.showHelp = false; return; }
    if (id.startsWith('level-')) { startLevel(Number(id.slice(6))); return; }
    if (id === 'freeplay') { startFreeplay(); return; }
    if (id.startsWith('mat-')) { g.material = id.slice(4); g.tool = 'beam'; sfx.click(); return; }
    if (id.startsWith('tool-')) { g.tool = id.slice(5); sfx.click(); return; }
    if (id === 'test') { testCrossing(); return; }
    if (id === 'demo') { demoBridge(); return; }
    if (id === 'clear') { clearBuild(); return; }
    if (id === 'back-build') { backToBuild(); return; }
    if (id === 'retest') { backToBuild(); testCrossing(); return; }
    if (id === 'retry') { startLevel(g.level.id); return; }
    if (id === 'next') {
      if (g.result && g.result.nextId) startLevel(g.result.nextId);
      else if (g.level) startLevel(g.level.id);
      return;
    }
    if (id === 'grav-down') { g.gravityScale = Math.max(0.5, g.gravityScale - 0.25); return; }
    if (id === 'grav-up') { g.gravityScale = Math.min(1.5, g.gravityScale + 0.25); return; }
    if (id === 'wind-toggle') { g.windOn = !g.windOn; return; }
    if (id === 'wreck') { swingWreck(); return; }
  }

  const actions = {
    button: onButton,
    eraseAt,
    spawnAt,
    bombAt,
    addBeam: addBeamFromGhost,
    setMaterial(m) { g.material = m; g.tool = 'beam'; },
    setTool(t) { g.tool = t; },
    toggleMute() { g.muted = !g.muted; setMuted(g.muted); },
    toggleHelp() { g.showHelp = !g.showHelp; },
    escape() {
      if (g.showHelp) { g.showHelp = false; return; }
      if (g.screen !== 'title') toMenu();
    },
    undo,
    space() {
      if (g.screen === 'title') { startLevel(1); return; }
      if (g.screen === 'build') { testCrossing(); return; }
      if (g.screen === 'result') { startLevel(g.level.id); return; }
      if (g.screen === 'freeplay') { swingWreck(); return; }
    },
  };

  attachInput(canvas, g, actions);

  // --- fixed-timestep update ---------------------------------------------
  let acc = 0; let last = performance.now();
  function update(dt) {
    // A staged screenshot freezes the world the instant its moment fires,
    // so the screenshot holds that exact frame (no result panel creeping in).
    if (g.shotFrozen) return;
    g.time += dt;
    // Wind: gusts on level 3, toggle in free play.
    if (g.level && g.level.wind) {
      g.windGust = (Math.sin(g.time * 0.8) + Math.sin(g.time * 1.7 + 1.3)) * 55;
      g.world.wind = g.windGust;
    } else if (g.screen === 'freeplay' && g.windOn) {
      g.windGust = (Math.sin(g.time * 0.9) + Math.sin(g.time * 2.1)) * 45;
      g.world.wind = g.windGust;
    } else {
      g.world.wind = 0;
      g.windGust = 0;
    }
    g.world.gravityScale = g.gravityScale;

    const t = g.truck;
    if (t && t.driving) {
      // Let the truck settle for a moment before the throttle opens.
      if (g.testTime > 0.3) driveTruck(g.world, t, dt);
      const speed = truckSpeed(g.world, t);
      t.wheelAngle = (t.wheelAngle || 0) + (speed * dt) / (t.spec.wheelR || 13);
      g.testTime += dt;
    }

    stepWorld(g.world, dt, MATERIALS);

    // Drain physics events.
    for (const ev of g.world.events) {
      if (ev.type === 'break') {
        g.brokenCount++;
        burst(ev.x, ev.y, ev.mat === 'wood' ? '#b07a3e' : ev.mat === 'steel' ? '#8b98ab' : '#d8c08a', 8, 140);
        g.shake = Math.max(g.shake, 5);
        sfx.breakBeam();
      }
    }
    g.world.events.length = 0;

    // Occasional creak from a highly stressed beam.
    if (Math.random() < 0.06) {
      const stressed = g.world.beams.find((b) => !b.broken && (b.stress || 0) > 0.85);
      if (stressed) sfx.creak();
    }

    // Truck outcome.
    if (t && t.driving && g.screen === 'test') {
      const cx = truckCenterX(g.world, t);
      const upright = truckUpright(g.world, t);
      if (cx > g.level.gap[1] + 50 && upright) {
        t.won = true;
        finishTest(true);
      } else if (truckFallen(g.world, t, DECK_Y) || g.testTime > 30 || (!upright && Math.abs(truckSpeed(g.world, t)) < 4 && g.testTime > 3)) {
        t.crashed = true;
        finishTest(false);
      }
    }

    // Particles.
    for (const pt of g.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
      pt.life -= dt;
    }
    g.particles = g.particles.filter((pt) => pt.life > 0);
    g.shake *= 0.88;
    if (g.shake < 0.3) g.shake = 0;

    checkShot(g);
  }

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;
    while (acc >= DT) {
      update(DT);
      acc -= DT;
    }
    g.buttons = [];
    // Rendering is imported lazily to keep this module free of cycles.
    drawFrame(g);
    requestAnimationFrame(frame);
  }

  // Filled in by main.js (drawGame) to avoid a render<->game import cycle.
  let drawFrame = () => {};
  g._setDraw = (fn) => { drawFrame = fn; };

  // ?shot= scenes are set up by main.js after creation.
  g._setupShot = (name, seed) => setupShot(g, name, seed);
  g._startLevel = startLevel;
  g._startFreeplay = startFreeplay;
  g._testCrossing = testCrossing;

  toMenu();
  requestAnimationFrame(frame);
  return g;
}
