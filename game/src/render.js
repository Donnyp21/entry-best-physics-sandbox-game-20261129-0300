// SPANSMITH — all canvas drawing: sky, cliffs, beams with stress colour,
// the truck, particles, and every HUD panel and button. Buttons it draws
// are registered into g.buttons for the input layer to hit-test.

import { DECK_Y, MATERIALS, MATERIAL_KEYS, VIEW } from './config.js';

const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";

function lerp(a, b, t) { return a + (b - a) * t; }
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(hexA, hexB, t) {
  const a = hexRgb(hexA); const b = hexRgb(hexB);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

// Beam colour: material colour tinted toward hot red as stress rises.
export function beamColor(matKey, stress) {
  const mat = MATERIALS[matKey];
  const t = Math.max(0, Math.min(1, (stress - 0.25) / 0.75));
  return mix(mat.color, '#e33d2e', t * t);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function button(ctx, g, id, x, y, w, h, label, opts = {}) {
  g.buttons.push({ id, x, y, w, h, disabled: !!opts.disabled });
  ctx.save();
  ctx.globalAlpha = opts.disabled ? 0.45 : 1;
  ctx.fillStyle = opts.active ? '#ffb347' : opts.danger ? '#c0392b' : '#2e3a4d';
  if (opts.primary) ctx.fillStyle = '#e2574c';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${opts.small ? 13 : 15}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function drawSky(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#2b3a67');
  grad.addColorStop(0.45, '#7a5a8c');
  grad.addColorStop(0.75, '#e08a5a');
  grad.addColorStop(1, '#f7c873');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Sun.
  const sx = 1050; const sy = 130;
  const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 120);
  sg.addColorStop(0, 'rgba(255,236,180,0.95)');
  sg.addColorStop(0.4, 'rgba(255,200,120,0.55)');
  sg.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sx - 130, sy - 130, 260, 260);
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
  // Clouds drift with world time.
  ctx.fillStyle = 'rgba(255,220,200,0.20)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + g.time * (6 + i * 2)) % 1500) - 120;
    const cy = 70 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 6, 50, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Parallax hills.
  ctx.fillStyle = '#5d4a72';
  ctx.beginPath(); ctx.moveTo(0, 520);
  for (let x = 0; x <= VIEW.w; x += 80) ctx.lineTo(x, 500 - Math.sin(x * 0.006 + 1.2) * 26);
  ctx.lineTo(VIEW.w, VIEW.h); ctx.lineTo(0, VIEW.h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a3a5e';
  ctx.beginPath(); ctx.moveTo(0, 560);
  for (let x = 0; x <= VIEW.w; x += 60) ctx.lineTo(x, 545 - Math.sin(x * 0.009 + 4.0) * 18);
  ctx.lineTo(VIEW.w, VIEW.h); ctx.lineTo(0, VIEW.h); ctx.closePath(); ctx.fill();
}

function drawTerrain(ctx, g) {
  const w = g.world;
  // Valley backdrop below the deck.
  ctx.fillStyle = '#3d2f4e';
  ctx.fillRect(0, DECK_Y, VIEW.w, VIEW.h - DECK_Y);
  // Cliff faces: warm rock with strata lines.
  for (const s of w.statics) {
    if (s.y1 === s.y2 && s.y1 === DECK_Y) continue; // plateau tops drawn below
    if (s.y1 === s.y2) continue; // valley floor, hidden by backdrop
    ctx.strokeStyle = '#6b4a35';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
  }
  // Plateau tops: grass strip + dirt.
  const level = g.level;
  const spans = level ? [[-20, level.gap[0]], [level.gap[1], 1300]] : [[-20, 1300]];
  for (const [x1, x2] of spans) {
    ctx.fillStyle = '#7a5a3a';
    ctx.fillRect(x1, DECK_Y, x2 - x1, VIEW.h - DECK_Y);
    ctx.fillStyle = '#5d8a4a';
    ctx.fillRect(x1, DECK_Y, x2 - x1, 14);
    ctx.fillStyle = '#6fa055';
    for (let x = x1 + 8; x < x2; x += 26) {
      ctx.fillRect(x, DECK_Y - 4, 3, 6);
      ctx.fillRect(x + 10, DECK_Y - 2, 3, 4);
    }
    // Rock strata on the cliff edge.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let y = DECK_Y + 34; y < VIEW.h - 10; y += 30) {
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y + 6); ctx.stroke();
    }
  }
  // Distance marker flags at the gap edges.
  if (level) {
    for (const x of level.gap) {
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(x - 1, DECK_Y - 46, 2, 46);
      ctx.beginPath(); ctx.moveTo(x, DECK_Y - 46); ctx.lineTo(x + 18, DECK_Y - 40); ctx.lineTo(x, DECK_Y - 34); ctx.closePath(); ctx.fill();
    }
  }
}

function drawBeams(ctx, g) {
  const w = g.world;
  const drawOne = (link, isRope) => {
    if (link.broken) return;
    const pa = w.points[link.a]; const pb = w.points[link.b];
    const mat = MATERIALS[link.mat];
    const col = beamColor(link.mat, link.stress || 0);
    ctx.save();
    if (link.stress > 0.75) {
      ctx.shadowColor = '#ff4d2e'; ctx.shadowBlur = 12;
    }
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    if (isRope) {
      // Slight sag for slack ropes.
      const mx = (pa.x + pb.x) / 2; const my = (pa.y + pb.y) / 2 + 5;
      ctx.lineWidth = mat.width;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.quadraticCurveTo(mx, my, pb.x, pb.y); ctx.stroke();
    } else {
      ctx.lineWidth = mat.width;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      // Material detail: wood grain / steel rivets.
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 1.5;
      if (link.mat === 'wood') {
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      } else if (link.mat === 'steel') {
        ctx.fillStyle = mat.light;
        for (const t of [0.33, 0.66]) {
          ctx.beginPath();
          ctx.arc(pa.x + (pb.x - pa.x) * t, pa.y + (pb.y - pa.y) * t, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  };
  for (const b of w.beams) drawOne(b, false);
  for (const r of w.ropes) drawOne(r, true);
  // Joints.
  for (const p of w.points) {
    if (p.dead) continue;
    if (p.kind === 'joint') {
      ctx.fillStyle = '#2e2a26';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(p.x - 1, p.y - 1, 1.2, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'anchor') {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a5a1a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x - 3, p.y); ctx.lineTo(p.x + 3, p.y); ctx.stroke();
    }
  }
}

function drawTruck(ctx, g) {
  const t = g.truck; if (!t) return;
  const w = g.world;
  const P = (i) => w.points[i];
  const [rb, fb, ft, rt] = t.pts;
  // Body.
  ctx.save();
  ctx.fillStyle = '#e2574c';
  ctx.strokeStyle = '#8f2f26'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(P(rb).x, P(rb).y); ctx.lineTo(P(fb).x, P(fb).y);
  ctx.lineTo(P(ft).x, P(ft).y); ctx.lineTo(P(rt).x, P(rt).y);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Cab + window.
  const cabX = (P(ft).x + P(rt).x) / 2 - 8;
  const cabY = (P(ft).y + P(rt).y) / 2;
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(cabX - 14, cabY - 16, 30, 16);
  ctx.fillStyle = '#7ec8e3';
  ctx.fillRect(cabX - 10, cabY - 13, 12, 10);
  // Cargo crates.
  if (t.spec.cargo > 0) {
    ctx.fillStyle = '#c98f3d';
    ctx.strokeStyle = '#7d5527'; ctx.lineWidth = 2;
    const bx = (P(rb).x + P(fb).x) / 2 - 4;
    const by = (P(rb).y + P(fb).y) / 2 - t.spec.h / 2 - 8;
    for (let i = 0; i < t.spec.cargo; i++) {
      const cx = bx - 14 + i * 30;
      ctx.fillRect(cx - 12, by - 12, 24, 24);
      ctx.strokeRect(cx - 12, by - 12, 24, 24);
      ctx.beginPath(); ctx.moveTo(cx - 12, by - 12); ctx.lineTo(cx + 12, by + 12); ctx.stroke();
    }
  }
  // Wheels with spokes.
  for (const wi of t.wheels) {
    const p = P(wi);
    ctx.fillStyle = '#26221f';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d8d2c4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 3, 0, Math.PI * 2); ctx.stroke();
    const a = (t.wheelAngle || 0) + (wi === t.wheels[0] ? 0 : Math.PI / 3);
    ctx.beginPath();
    for (let s = 0; s < 3; s++) {
      const ang = a + s * Math.PI * 2 / 3;
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(ang) * (p.r - 4), p.y + Math.sin(ang) * (p.r - 4));
    }
    ctx.stroke();
    ctx.fillStyle = '#8a8172';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawProps(ctx, g) {
  const w = g.world;
  for (const p of w.points) {
    if (p.dead) continue;
    if (p.kind === 'ball') {
      ctx.fillStyle = p.color || '#4aa3df';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.25, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'crate') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = '#c98f3d';
      ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
      ctx.strokeStyle = '#7d5527'; ctx.lineWidth = 2;
      ctx.strokeRect(-p.r, -p.r, p.r * 2, p.r * 2);
      ctx.beginPath(); ctx.moveTo(-p.r, -p.r); ctx.lineTo(p.r, p.r); ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'wreckball') {
      ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.craneX, p.craneY); ctx.lineTo(p.x, p.y); ctx.stroke();
      const grad = ctx.createRadialGradient(p.x - 8, p.y - 8, 4, p.x, p.y, p.r);
      grad.addColorStop(0, '#6a6a72'); grad.addColorStop(1, '#232326');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(p.x - 8, p.y - 9, 6, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawParticles(ctx, g) {
  for (const pt of g.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, g) {
  const gh = g.ghost;
  if (!gh) return;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = gh.valid ? '#ffffff' : '#ff5a4d';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(gh.x1, gh.y1); ctx.lineTo(gh.x2, gh.y2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = gh.valid ? '#fff' : '#ff5a4d';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  const label = gh.valid ? `${gh.matName} — ${gh.cost} credits` : gh.reason;
  ctx.fillText(label, gh.x2 + 10, gh.y2 - 8);
  ctx.restore();
}

// --- HUD -----------------------------------------------------------------

function drawTopBar(ctx, g) {
  ctx.fillStyle = 'rgba(20,22,38,0.82)';
  ctx.fillRect(0, 0, VIEW.w, 46);
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('SPANSMITH', 16, 24);
  ctx.fillStyle = '#cfd6e4';
  ctx.font = `15px ${FONT}`;
  const sub = g.screen === 'freeplay' ? 'Free Play Sandbox'
    : g.level ? `Level ${g.level.id} — ${g.level.name}` : 'Physics sandbox';
  ctx.fillText(sub, 150, 25);
  // Budget bar.
  if (g.level && g.screen !== 'freeplay') {
    const left = g.level.budget - g.spent;
    const bx = 560; const bw = 260;
    ctx.fillStyle = '#1a1e2e';
    roundRect(ctx, bx, 14, bw, 18, 9); ctx.fill();
    ctx.fillStyle = left < 0 ? '#e33d2e' : left < g.level.budget * 0.2 ? '#ffb347' : '#7ec850';
    const frac = Math.max(0, Math.min(1, left / g.level.budget));
    roundRect(ctx, bx, 14, bw * frac, 18, 9); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Budget ${left} / ${g.level.budget}`, bx + bw / 2, 24);
    ctx.textAlign = 'left';
  }
  // Wind indicator.
  if (g.level && g.level.wind) {
    ctx.fillStyle = '#9fd8ff';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(g.windGust > 0.3 ? '💨 Gust!' : 'Windy', 850, 24);
  }
  button(ctx, g, 'mute', 1120, 8, 62, 30, g.muted ? 'Muted' : 'Sound', { small: true });
  button(ctx, g, 'menu', 1190, 8, 62, 30, 'Menu', { small: true });
}

function drawToolbar(ctx, g) {
  const x = 12; const y = 58; const w = 168;
  ctx.fillStyle = 'rgba(20,22,38,0.82)';
  roundRect(ctx, x, y, w, 300, 12); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('BUILD', x + 14, y + 18);
  let by = y + 38;
  for (const key of MATERIAL_KEYS) {
    const m = MATERIALS[key];
    const active = g.tool === 'beam' && g.material === key;
    g.buttons.push({ id: `mat-${key}`, x: x + 10, y: by, w: w - 20, h: 34 });
    ctx.fillStyle = active ? '#ffb347' : '#2e3a4d';
    roundRect(ctx, x + 10, by, w - 20, 34, 8); ctx.fill();
    ctx.fillStyle = m.color;
    ctx.beginPath(); ctx.arc(x + 26, by + 17, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(m.name, x + 42, by + 18);
    ctx.fillStyle = '#cfd6e4';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${m.cost}/px`, x + w - 18, by + 18);
    ctx.textAlign = 'left';
    by += 42;
  }
  // Tools.
  const tools = g.screen === 'freeplay'
    ? [['grab', 'Grab / drag'], ['ball', 'Spawn ball'], ['crate', 'Spawn crate'], ['bomb', 'Bomb!']]
    : [['beam', 'Beam (drag)'], ['erase', 'Erase beam']];
  for (const [id, label] of tools) {
    const active = g.tool === id;
    g.buttons.push({ id: `tool-${id}`, x: x + 10, y: by, w: w - 20, h: 30 });
    ctx.fillStyle = active ? '#ffb347' : '#2e3a4d';
    roundRect(ctx, x + 10, by, w - 20, 30, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `13px ${FONT}`;
    ctx.fillText(label, x + 20, by + 16);
    by += 36;
  }
  // Stress legend.
  ctx.fillStyle = '#cfd6e4';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('Beam stress:', x + 14, by + 8);
  const grad = ctx.createLinearGradient(x + 14, 0, x + w - 14, 0);
  grad.addColorStop(0, '#7ec850'); grad.addColorStop(0.5, '#ffd166'); grad.addColorStop(1, '#e33d2e');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 14, by + 18, w - 28, 8);
  ctx.fillStyle = '#8a93a6';
  ctx.font = `11px ${FONT}`;
  ctx.fillText('fine', x + 14, by + 38);
  ctx.textAlign = 'right';
  ctx.fillText('snapping!', x + w - 14, by + 38);
  ctx.textAlign = 'left';
}

function drawActionBar(ctx, g) {
  const y = VIEW.h - 52;
  ctx.fillStyle = 'rgba(20,22,38,0.82)';
  ctx.fillRect(0, y, VIEW.w, 52);
  if (g.screen === 'build') {
    button(ctx, g, 'test', 200, y + 10, 170, 34, '▶  TEST CROSSING', { primary: true });
    button(ctx, g, 'demo', 385, y + 10, 150, 34, 'Demo bridge', {});
    button(ctx, g, 'clear', 550, y + 10, 110, 34, 'Clear', { danger: true });
    ctx.fillStyle = '#cfd6e4';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Drag between joints to build · 1/2/3 material · E erase · Space to test', 690, y + 27);
  } else if (g.screen === 'test') {
    button(ctx, g, 'back-build', 200, y + 10, 190, 34, '◀  Back to building', {});
    button(ctx, g, 'retest', 405, y + 10, 130, 34, '↻  Run again', {});
    ctx.fillStyle = '#cfd6e4';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const t = g.truck;
    const status = t && t.won ? 'Crossed! 🎉' : t && t.crashed ? 'It fell…' : 'Crossing… hold tight';
    ctx.fillText(status, 570, y + 27);
  } else if (g.screen === 'freeplay') {
    button(ctx, g, 'wreck', 200, y + 10, 170, 34, 'Swing wrecking ball', {});
    button(ctx, g, 'clear', 385, y + 10, 110, 34, 'Clear all', { danger: true });
    ctx.fillStyle = '#cfd6e4';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Drag the wrecking ball, drop crates, bomb things. No budget, no rules.', 520, y + 27);
  }
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(12,14,26,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('SPANSMITH', VIEW.w / 2, 150);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Build it. Stress it. Drive across it.', VIEW.w / 2, 196);
  ctx.fillStyle = '#cfd6e4';
  ctx.font = `16px ${FONT}`;
  ctx.fillText('A verlet-physics bridge-building sandbox — wood, steel and rope,', VIEW.w / 2, 228);
  ctx.fillText('three canyons to cross, and a free-play yard to smash.', VIEW.w / 2, 252);
  // Level cards.
  const cards = [
    { id: 'level-1', title: '1 · First Span', sub: '300 px gap · light cart', x: 190 },
    { id: 'level-2', title: '2 · Heavy Haul', sub: '400 px gap · loaded hauler', x: 490 },
    { id: 'level-3', title: '3 · The Long Haul', sub: '480 px gap · rig + gusts', x: 790 },
  ];
  for (const c of cards) {
    g.buttons.push({ id: c.id, x: c.x, y: 300, w: 260, h: 130 });
    ctx.fillStyle = 'rgba(20,22,38,0.88)';
    roundRect(ctx, c.x, 300, 260, 130, 14); ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(c.title, c.x + 130, 345);
    ctx.fillStyle = '#cfd6e4';
    ctx.font = `14px ${FONT}`;
    ctx.fillText(c.sub, c.x + 130, 378);
    ctx.fillStyle = '#ffb347';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText('▶  PLAY', c.x + 130, 408);
  }
  // Free play card.
  g.buttons.push({ id: 'freeplay', x: 440, y: 452, w: 400, h: 64 });
  ctx.fillStyle = 'rgba(20,22,38,0.88)';
  roundRect(ctx, 440, 452, 400, 64, 14); ctx.fill();
  ctx.strokeStyle = '#7ec850'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('🛠  Free Play Sandbox', 640, 478);
  ctx.fillStyle = '#cfd6e4';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('No budget · wrecking ball · bombs · gravity slider', 640, 502);
  ctx.fillStyle = '#8a93a6';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Mouse to build · 1/2/3 materials · E erase · Space test · M mute', VIEW.w / 2, 570);
  ctx.fillText('Original game by the SPANSMITH workshop — no assets borrowed, everything drawn in code.', VIEW.w / 2, 596);
  ctx.textAlign = 'left';
}

function drawResult(ctx, g) {
  const r = g.result; if (!r) return;
  ctx.fillStyle = 'rgba(12,14,26,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cx = VIEW.w / 2; const cy = 300;
  ctx.fillStyle = 'rgba(20,22,38,0.95)';
  roundRect(ctx, cx - 260, cy - 150, 520, 300, 16); ctx.fill();
  ctx.strokeStyle = r.won ? '#7ec850' : '#e33d2e'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = r.won ? '#7ec850' : '#ff8a7a';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(r.won ? 'CROSSING COMPLETE!' : 'INTO THE CANYON…', cx, cy - 96);
  if (r.won) {
    ctx.font = '44px sans-serif';
    ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), cx, cy - 40);
  }
  ctx.fillStyle = '#fff';
  ctx.font = `16px ${FONT}`;
  const lines = [
    `Beams broken: ${r.broken}`,
    `Spent ${r.spent} of ${r.budget} credits (${r.budget - r.spent} left)`,
    r.won ? `Best crossing: ${r.bestX} px across` : 'The truck never made it over.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, cy + 6 + i * 26));
  button(ctx, g, 'retry', cx - 240, cy + 96, 140, 40, '↻  Retry', {});
  button(ctx, g, 'next', cx - 80, cy + 96, 140, 40, r.won && r.nextId ? 'Next level ▶' : 'Build again', { primary: true, disabled: !r.won && !r.nextId && false });
  button(ctx, g, 'menu', cx + 80, cy + 96, 140, 40, 'Menu', {});
  ctx.textAlign = 'left';
}

function drawHelp(ctx, g) {
  ctx.fillStyle = 'rgba(12,14,26,0.7)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cx = VIEW.w / 2;
  ctx.fillStyle = 'rgba(20,22,38,0.97)';
  roundRect(ctx, cx - 300, 120, 600, 440, 16); ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('How to play', cx, 165);
  ctx.fillStyle = '#fff';
  ctx.font = `15px ${FONT}`;
  const lines = [
    'GOAL — get the truck from the left cliff to the right one.',
    '',
    'BUILD — drag from one joint (or gold anchor) to another.',
    'Snap to the grid; beams cost credits per pixel.',
    'Wood is cheap and bendy · Steel is stiff and dear · Rope holds',
    'only in tension — great for hanging a deck, useless as a strut.',
    '',
    'TRIANGULATE — triangles don’t rack. A flat deck will sag and snap.',
    'Keep the roadway clear: build your truss BELOW the deck line,',
    'or the truck will ram your own verticals.',
    'Watch beam colours: green → yellow → red means it is about to go.',
    '',
    'TEST — Space (or the TEST button) sends the truck. If it falls,',
    'go back, brace the weak span, and run it again.',
    '',
    'FREE PLAY — no budget. Drag the wrecking ball, drop crates,',
    'bomb things. Gravity slider lives on the right.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 200 + i * 24));
  button(ctx, g, 'close-help', cx - 70, 500, 140, 38, 'Got it!', { primary: true });
  ctx.textAlign = 'left';
}

// Gravity slider (free play, right side).
function drawFreeplayPanel(ctx, g) {
  const x = VIEW.w - 190; const y = 58;
  ctx.fillStyle = 'rgba(20,22,38,0.82)';
  roundRect(ctx, x, y, 178, 120, 12); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('SANDBOX', x + 14, y + 18);
  ctx.fillStyle = '#cfd6e4';
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`Gravity ${(g.gravityScale || 1).toFixed(1)}×`, x + 14, y + 48);
  g.buttons.push({ id: 'grav-down', x: x + 14, y: y + 60, w: 40, h: 26 });
  g.buttons.push({ id: 'grav-up', x: x + 124, y: y + 60, w: 40, h: 26 });
  ctx.fillStyle = '#2e3a4d';
  roundRect(ctx, x + 14, y + 60, 40, 26, 6); ctx.fill();
  roundRect(ctx, x + 124, y + 60, 40, 26, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText('−', x + 34, y + 74);
  ctx.fillText('+', x + 144, y + 74);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfd6e4';
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`Wind: ${g.windOn ? 'ON' : 'off'}`, x + 14, y + 104);
  g.buttons.push({ id: 'wind-toggle', x: x + 90, y: y + 92, w: 74, h: 24 });
  ctx.fillStyle = g.windOn ? '#7ec850' : '#2e3a4d';
  roundRect(ctx, x + 90, y + 92, 74, 24, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText(g.windOn ? 'Blowing' : 'Calm', x + 127, y + 105);
  ctx.textAlign = 'left';
}

export function drawGame(ctx, g) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  if (g.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  drawSky(ctx, g);
  if (g.screen !== 'title') {
    drawTerrain(ctx, g);
    drawBeams(ctx, g);
    drawProps(ctx, g);
    drawTruck(ctx, g);
    drawParticles(ctx, g);
    drawGhost(ctx, g);
  } else {
    // Title still shows the valley behind the overlay.
    drawTerrain(ctx, g);
    drawBeams(ctx, g);
    drawParticles(ctx, g);
  }
  ctx.restore();
  if (g.screen === 'title') {
    drawTitle(ctx, g);
  } else {
    drawTopBar(ctx, g);
    if (g.screen === 'build' || g.screen === 'test') drawToolbar(ctx, g);
    if (g.screen === 'freeplay') { drawToolbar(ctx, g); drawFreeplayPanel(ctx, g); }
    drawActionBar(ctx, g);
    if (g.screen === 'result') drawResult(ctx, g);
  }
  if (g.showHelp) drawHelp(ctx, g);
  // Toast message.
  if (g.toast && g.toastUntil > g.time) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (g.toastUntil - g.time) * 2);
    ctx.fillStyle = 'rgba(20,22,38,0.9)';
    const tw = ctx.measureText(g.toast).width + 36;
    roundRect(ctx, VIEW.w / 2 - tw / 2, 60, tw, 36, 10); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(g.toast, VIEW.w / 2, 79);
    ctx.restore();
  }
}
