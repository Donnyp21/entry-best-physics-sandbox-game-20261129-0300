// SPANSMITH — the verlet physics engine: points, beams, ropes, static
// segments, circle collisions, breakage by accumulated strain damage.
// No libraries: plain integration + constraint relaxation.

import { GRAVITY } from './config.js';

export function createWorld() {
  return {
    points: [], // {x,y,px,py,ax,ay,invMass,pinned,r,group,touching,kind}
    beams: [], // {a,b,rest,mat,broken,strain,stress,damage}
    ropes: [], // {a,b,rest,mat:'rope',broken,strain,stress,damage}
    statics: [], // {x1,y1,x2,y2}
    time: 0,
    wind: 0, // px/s^2 horizontal, gusted by the game layer
    gravityScale: 1,
    events: [], // {type:'break'|'land'|'win', x,y} drained by the game each frame
  };
}

export function addPoint(w, x, y, opts = {}) {
  const p = {
    x, y, px: x, py: y, ax: 0, ay: 0,
    invMass: opts.invMass ?? 1,
    pinned: !!opts.pinned,
    r: opts.r ?? 2,
    group: opts.group ?? 'build',
    kind: opts.kind ?? 'joint',
    body: opts.body ?? null, // rigid-body tag: same-body parts never collide
    touching: false,
    dead: false,
  };
  w.points.push(p);
  return w.points.length - 1;
}

export function addBeam(w, a, b, matKey, opts = {}) {
  const pa = w.points[a]; const pb = w.points[b];
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  const beam = { a, b, rest, mat: matKey, broken: false, strain: 0, stress: 0, damage: 0, unbreakable: !!opts.unbreakable, body: opts.body ?? null };
  w.beams.push(beam);
  return w.beams.length - 1;
}

export function addRope(w, a, b) {
  const pa = w.points[a]; const pb = w.points[b];
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  const rope = { a, b, rest, mat: 'rope', broken: false, strain: 0, stress: 0, damage: 0 };
  w.ropes.push(rope);
  return w.ropes.length - 1;
}

export function addStatic(w, x1, y1, x2, y2) {
  w.statics.push({ x1, y1, x2, y2 });
}

export function removeBeam(w, beam) {
  beam.broken = true;
  beam.removed = true;
}

function integrate(w, dt) {
  const g = GRAVITY * w.gravityScale * dt * dt;
  const wind = w.wind * dt * dt;
  for (const p of w.points) {
    if (p.pinned || p.dead) continue;
    const vx = (p.x - p.px) * 0.999;
    const vy = (p.y - p.py) * 0.999;
    p.px = p.x; p.py = p.y;
    p.x += vx + p.ax * dt * dt + wind;
    p.y += vy + p.ay * dt * dt + g;
    p.ax = 0; p.ay = 0;
    p.touching = false;
  }
}

// Simpler, correct weighting: move each end by its share of the error.
function solveLinkWeighted(w, link, mat) {
  const pa = w.points[link.a]; const pb = w.points[link.b];
  if (pa.dead || pb.dead) return;
  const dx = pb.x - pa.x; const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  if (mat.tensionOnly && dist <= link.rest) return;
  const diff = (dist - link.rest) / dist * (mat.stiffness ?? 1);
  const wa = pa.pinned ? 0 : pa.invMass;
  const wb = pb.pinned ? 0 : pb.invMass;
  const sum = wa + wb;
  if (sum === 0) return;
  const cx = dx * diff; const cy = dy * diff;
  pa.x += cx * (wa / sum); pa.y += cy * (wa / sum);
  pb.x -= cx * (wb / sum); pb.y -= cy * (wb / sum);
}

function collideStatics(w) {
  for (const p of w.points) {
    if (p.pinned || p.dead) continue;
    for (const s of w.statics) {
      const dx = s.x2 - s.x1; const dy = s.y2 - s.y1;
      const len2 = dx * dx + dy * dy || 1;
      let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = s.x1 + dx * t; const cy = s.y1 + dy * t;
      let ox = p.x - cx; let oy = p.y - cy;
      const d = Math.hypot(ox, oy);
      const min = p.r;
      if (d < min && d > 0.0001) {
        ox /= d; oy /= d;
        const push = min - d;
        p.x += ox * push; p.y += oy * push;
        // Friction: bleed tangential velocity on contact. Wheels roll
        // freely (a verlet point-wheel has no spin to spend), everything
        // else grips.
        if (p.kind !== 'wheel') {
          const vx = p.x - p.px; const vy = p.y - p.py;
          const tx = -oy; const ty = ox;
          const vt = vx * tx + vy * ty;
          p.px += tx * vt * 0.25; p.py += ty * vt * 0.25;
        }
        p.touching = true;
      }
    }
  }
}

function collideBeams(w) {
  for (const p of w.points) {
    if (p.pinned || p.dead || p.kind === 'joint') continue;
    for (const b of w.beams) {
      if (b.broken) continue;
      if (p.body && b.body === p.body) continue; // same rigid body: no self-collision
      const pa = w.points[b.a]; const pb = w.points[b.b];
      const dx = pb.x - pa.x; const dy = pb.y - pa.y;
      const len2 = dx * dx + dy * dy || 1;
      let t = ((p.x - pa.x) * dx + (p.y - pa.y) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = pa.x + dx * t; const cy = pa.y + dy * t;
      let ox = p.x - cx; let oy = p.y - cy;
      const d = Math.hypot(ox, oy);
      const min = p.r + 3;
      if (d < min && d > 0.0001) {
        ox /= d; oy /= d;
        const push = min - d;
        p.x += ox * push; p.y += oy * push;
        if (p.kind !== 'wheel') {
          const vx = p.x - p.px; const vy = p.y - p.py;
          const tx = -oy; const ty = ox;
          const vt = vx * tx + vy * ty;
          p.px += tx * vt * 0.3; p.py += ty * vt * 0.3;
        }
        p.touching = true;
      }
    }
  }
}

function collideCircles(w) {
  const pts = w.points;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    if (a.pinned || a.dead || a.kind === 'joint' || a.kind === 'anchor') continue;
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      if (b.pinned || b.dead || b.kind === 'joint' || b.kind === 'anchor') continue;
      if (a.body && a.body === b.body) continue; // same rigid body
      const dx = b.x - a.x; const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 < min * min && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const push = (min - d) / d * 0.5;
        const wa = a.invMass; const wb = b.invMass;
        const sum = wa + wb || 1;
        a.x -= dx * push * 2 * (wa / sum); a.y -= dy * push * 2 * (wa / sum);
        b.x += dx * push * 2 * (wb / sum); b.y += dy * push * 2 * (wb / sum);
        a.touching = true; b.touching = true;
      }
    }
  }
}

function measureAndBreak(w, links, mats) {
  for (const link of links) {
    if (link.broken || link.unbreakable) continue;
    const mat = mats[link.mat];
    const pa = w.points[link.a]; const pb = w.points[link.b];
    const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const strain = Math.abs(dist - link.rest) / link.rest;
    link.strain = strain;
    link.stress = Math.min(1.5, strain / mat.breakStrain);
    if (link.stress > 1.0) {
      // Sustained overload only: a beam at 80% of its break strain creaks
      // and holds; one past its strain snaps after a short overload.
      link.damage += (link.stress - 1.0) * 0.05;
    } else {
      link.damage = Math.max(0, link.damage - 0.01);
    }
    if (link.damage >= 0.5) {
      link.broken = true;
      const mx = (pa.x + pb.x) / 2; const my = (pa.y + pb.y) / 2;
      w.events.push({ type: 'break', x: mx, y: my, mat: link.mat });
    }
  }
}

export function stepWorld(w, dt, mats) {
  const SUB = 2;
  const h = dt / SUB;
  for (let s = 0; s < SUB; s++) {
    integrate(w, h);
    for (let i = 0; i < 5; i++) {
      for (const b of w.beams) if (!b.broken) solveLinkWeighted(w, b, mats[b.mat]);
      for (const r of w.ropes) if (!r.broken) solveLinkWeighted(w, r, mats.rope);
    }
    collideStatics(w);
    collideBeams(w);
    collideCircles(w);
    for (let i = 0; i < 2; i++) {
      for (const b of w.beams) if (!b.broken) solveLinkWeighted(w, b, mats[b.mat]);
      for (const r of w.ropes) if (!r.broken) solveLinkWeighted(w, r, mats.rope);
    }
    collideStatics(w);
    collideBeams(w);
  }
  measureAndBreak(w, w.beams, mats);
  measureAndBreak(w, w.ropes, mats);
  w.time += dt;
}

// Nearest joint point within radius (for snapping / grabbing).
export function pointNear(w, x, y, radius, group = null) {
  let best = -1; let bestD = radius;
  for (let i = 0; i < w.points.length; i++) {
    const p = w.points[i];
    if (p.dead) continue;
    if (group && p.group !== group) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

// Nearest unbroken beam whose segment passes within radius of (x, y).
export function beamNear(w, x, y, radius) {
  let best = -1; let bestD = radius;
  for (let i = 0; i < w.beams.length; i++) {
    const b = w.beams[i];
    if (b.broken) continue;
    const pa = w.points[b.a]; const pb = w.points[b.b];
    const dx = pb.x - pa.x; const dy = pb.y - pa.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - pa.x) * dx + (y - pa.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - (pa.x + dx * t), y - (pa.y + dy * t));
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
