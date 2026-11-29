// SPANSMITH — the truck: a verlet vehicle (chassis points + two driven
// wheels on springy suspension) and the code that drives it.

import { addBeam, addPoint } from './physics.js';
import { TRUCKS } from './config.js';

// Builds a truck with its rear axle at (x, y) on the ground; y is the
// wheel-centre height. Returns {kind, spec, pts, wheels, chassis, angle}.
export function buildTruck(w, kind, x, y) {
  const spec = TRUCKS[kind];
  const m = spec.mass;
  const hw = spec.w / 2; const hh = spec.h / 2;
  const wheelY = y;
  const bodyY = y - spec.wheelR - hh + 4;
  // Chassis corners: rear-bottom, front-bottom, front-top, rear-top.
  const body = 'truck';
  const rb = addPoint(w, x - hw + 8, bodyY + hh, { invMass: 1 / m, r: 3, group: 'truck', kind: 'truck', body });
  const fb = addPoint(w, x + hw - 8, bodyY + hh, { invMass: 1 / m, r: 3, group: 'truck', kind: 'truck', body });
  const ft = addPoint(w, x + hw - 8, bodyY - hh, { invMass: 1 / m, r: 3, group: 'truck', kind: 'truck', body });
  const rt = addPoint(w, x - hw + 8, bodyY - hh, { invMass: 1 / m, r: 3, group: 'truck', kind: 'truck', body });
  // Wheels.
  const wr = addPoint(w, x - hw + 16, wheelY, { invMass: 0.8 / m, r: spec.wheelR, group: 'truck', kind: 'wheel', body });
  const wf = addPoint(w, x + hw - 16, wheelY, { invMass: 0.8 / m, r: spec.wheelR, group: 'truck', kind: 'wheel', body });
  // Rigid chassis + cross brace (unbreakable: the truck is one vehicle).
  const UB = { unbreakable: true, body: 'truck' };
  addBeam(w, rb, fb, 'steel', UB);
  addBeam(w, fb, ft, 'steel', UB);
  addBeam(w, ft, rt, 'steel', UB);
  addBeam(w, rt, rb, 'steel', UB);
  addBeam(w, rb, ft, 'steel', UB);
  addBeam(w, fb, rt, 'steel', UB);
  // Suspension: soft links from chassis to wheels.
  addBeam(w, rb, wr, 'steel', UB);
  addBeam(w, rt, wr, 'steel', UB);
  addBeam(w, fb, wf, 'steel', UB);
  addBeam(w, ft, wf, 'steel', UB);
  // Axle: keep the wheels apart.
  addBeam(w, wr, wf, 'steel', UB);
  const truck = {
    kind, spec, pts: [rb, fb, ft, rt], wheels: [wr, wf],
    all: [rb, fb, ft, rt, wr, wf],
    driving: false, won: false, crashed: false,
    maxX: x, startX: x,
  };
  return truck;
}

// Drive: when a wheel touches the ground (or a deck beam), push it forward.
// Returns true while the truck is still moving under its own power.
export function driveTruck(w, truck, dt) {
  if (!truck.driving || truck.won) return false;
  const spec = truck.spec;
  const speed = truckSpeed(w, truck);
  const target = 95; // px/s cruise
  for (const wi of truck.wheels) {
    const p = w.points[wi];
    if (!p.touching) continue;
    if (speed < target) p.ax += spec.drive;
  }
  const cx = truckCenterX(w, truck);
  if (cx > truck.maxX) truck.maxX = cx;
  return true;
}

export function truckSpeed(w, truck) {
  let vx = 0; let n = 0;
  for (const i of truck.all) {
    const p = w.points[i];
    vx += (p.x - p.px) * 60; n++;
  }
  return vx / Math.max(1, n);
}

export function truckCenterX(w, truck) {
  let x = 0;
  for (const i of truck.pts) x += w.points[i].x;
  return x / truck.pts.length;
}

export function truckCenterY(w, truck) {
  let y = 0;
  for (const i of truck.pts) y += w.points[i].y;
  return y / truck.pts.length;
}

// Upright while the roof points sit above the floor points.
export function truckUpright(w, truck) {
  const top = (w.points[truck.pts[2]].y + w.points[truck.pts[3]].y) / 2;
  const bot = (w.points[truck.pts[0]].y + w.points[truck.pts[1]].y) / 2;
  return top < bot - 4;
}

// Has any part of the truck fallen into the valley (below deck level)?
export function truckFallen(w, truck, deckY) {
  return truckCenterY(w, truck) > deckY + 90;
}
