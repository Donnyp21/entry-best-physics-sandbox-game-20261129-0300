// SPANSMITH — bootstrap: canvas setup, game creation, the draw wiring,
// ?shot= / ?seed= handling, and the debug handle the local grader reads.

import { createGame } from './game.js';
import { drawGame } from './render.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const g = createGame(canvas);
g._setDraw((state) => {
  const ctx = canvas.getContext('2d');
  drawGame(ctx, state);
});

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);

// Debug handle for local grading (and nothing else): screen, truck state,
// budget, and the shot-ready flag the screenshot script waits on.
window.__spansmith = {
  get screen() { return g.screen; },
  get level() { return g.level ? g.level.id : null; },
  get spent() { return g.spent; },
  get broken() { return g.brokenCount; },
  get result() { return g.result; },
  get truckX() {
    if (!g.truck) return null;
    let x = 0;
    for (const i of g.truck.pts) x += g.world.points[i].x;
    return Math.round(x / g.truck.pts.length);
  },
  get state() { return g; },
};
window.__shotReady = false;

const shot = params.get('shot');
if (shot) {
  // Let the first frame settle, then arrange the staged scene.
  requestAnimationFrame(() => {
    g._setupShot(shot, seed);
  });
}
