// SPANSMITH — pointer + keyboard input: build tools (drag beams, erase),
// free-play spawning and grabbing, and button hit-testing. The game layer
// owns state; this file only translates events into game actions.

import { beamNear, pointNear } from './physics.js';
import { DECK_Y, GRID, MATERIALS } from './config.js';

export function canvasPos(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) * (canvas.width / r.width),
    y: (ev.clientY - r.top) * (canvas.height / r.height),
  };
}

function snapPoint(g, x, y) {
  const w = g.world;
  // Snap to a nearby joint or gold anchor first (build/anchor groups only).
  let best = -1; let bestD = 30;
  for (const grp of ['build', 'anchor']) {
    const idx = pointNear(w, x, y, 30, grp);
    if (idx >= 0) {
      const p = w.points[idx];
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = idx; }
    }
  }
  if (best >= 0) {
    const p = w.points[best];
    return { x: p.x, y: p.y, joint: best };
  }
  // Otherwise the grid.
  return { x: Math.round(x / GRID) * GRID, y: Math.round(y / GRID) * GRID, joint: -1 };
}

function beamCost(matKey, len) {
  return Math.ceil(len * MATERIALS[matKey].cost);
}

function buttonAt(g, x, y) {
  for (let i = g.buttons.length - 1; i >= 0; i--) {
    const b = g.buttons[i];
    if (b.disabled) continue;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

// Find an existing unbroken beam between two point indices.
function existingBeam(w, a, b) {
  for (const beam of w.beams) {
    if (beam.broken) continue;
    if ((beam.a === a && beam.b === b) || (beam.a === b && beam.b === a)) return beam;
  }
  return null;
}

export function attachInput(canvas, g, act) {
  const mouse = g.mouse;

  canvas.addEventListener('pointerdown', (ev) => {
    const { x, y } = canvasPos(canvas, ev);
    mouse.x = x; mouse.y = y; mouse.down = true;
    const btn = buttonAt(g, x, y);
    if (btn) { act.button(btn); return; }
    if (g.showHelp) return;
    if (g.screen === 'build' || g.screen === 'freeplay') {
      if (g.tool === 'erase') {
        act.eraseAt(x, y);
        return;
      }
      if (g.tool === 'grab') {
        const idx = pointNear(g.world, x, y, 40);
        if (idx >= 0) {
          const p = g.world.points[idx];
          if (p.kind === 'ball' || p.kind === 'crate' || p.kind === 'wreckball') {
            g.grabbed = idx;
          }
        }
        return;
      }
      if (g.tool === 'ball' || g.tool === 'crate') {
        act.spawnAt(g.tool, x, y);
        return;
      }
      if (g.tool === 'bomb') {
        act.bombAt(x, y);
        return;
      }
      // Beam tool: begin a drag from the snapped start point.
      const s = snapPoint(g, x, y);
      mouse.dragStart = s;
      mouse.dragging = true;
      g.ghost = null;
    }
  });

  canvas.addEventListener('pointermove', (ev) => {
    const { x, y } = canvasPos(canvas, ev);
    const dx = x - mouse.x; const dy = y - mouse.y;
    mouse.x = x; mouse.y = y;
    if (g.grabbed != null) {
      const p = g.world.points[g.grabbed];
      if (p) {
        p.px = p.x - dx; p.py = p.y - dy;
        p.x = x; p.y = y;
      }
      return;
    }
    if (mouse.dragging && mouse.dragStart && (g.screen === 'build' || g.screen === 'freeplay')) {
      const s = mouse.dragStart;
      const e = snapPoint(g, x, y);
      const len = Math.hypot(e.x - s.x, e.y - s.y);
      const mat = MATERIALS[g.material];
      const cost = beamCost(g.material, len);
      let valid = true; let reason = '';
      if (len < 12) { valid = false; reason = 'Too short — drag further'; }
      else if (len > mat.maxLen) { valid = false; reason = `Too long — ${mat.name} spans ${mat.maxLen}px max`; }
      else if (s.joint >= 0 && e.joint >= 0 && s.joint === e.joint) { valid = false; reason = 'Same joint'; }
      else if (s.joint >= 0 && e.joint >= 0 && existingBeam(g.world, s.joint, e.joint)) { valid = false; reason = 'Beam already there'; }
      else if (g.level && g.spent + cost > g.level.budget) { valid = false; reason = 'Over budget!'; }
      else if (e.y > DECK_Y + 170 || s.y > DECK_Y + 170) { valid = false; reason = 'Too deep — build near the deck'; }
      g.ghost = { x1: s.x, y1: s.y, x2: e.x, y2: e.y, valid, cost, reason, matName: mat.name, startJoint: s.joint, endJoint: e.joint };
    }
  });

  canvas.addEventListener('pointerup', (ev) => {
    const { x, y } = canvasPos(canvas, ev);
    mouse.x = x; mouse.y = y; mouse.down = false;
    if (g.grabbed != null) { g.grabbed = null; return; }
    if (mouse.dragging && g.ghost && g.ghost.valid && (g.screen === 'build' || g.screen === 'freeplay')) {
      act.addBeam(g.ghost);
    }
    mouse.dragging = false;
    mouse.dragStart = null;
    g.ghost = null;
  });

  canvas.addEventListener('pointerleave', () => {
    mouse.down = false;
    mouse.dragging = false;
    g.grabbed = null;
    g.ghost = null;
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const k = ev.code;
    if (k === 'Digit1') act.setMaterial('wood');
    else if (k === 'Digit2') act.setMaterial('steel');
    else if (k === 'Digit3') act.setMaterial('rope');
    else if (k === 'KeyE') act.setTool(g.tool === 'erase' ? 'beam' : 'erase');
    else if (k === 'KeyM') act.toggleMute();
    else if (k === 'KeyH') act.toggleHelp();
    else if (k === 'Escape') act.escape();
    else if (k === 'KeyU') act.undo();
    else if (k === 'Space') {
      ev.preventDefault();
      act.space();
    }
  });

  // Keep the beam tool honest when the pointer leaves mid-drag.
  window.addEventListener('blur', () => {
    mouse.dragging = false;
    g.grabbed = null;
    g.ghost = null;
  });
}
