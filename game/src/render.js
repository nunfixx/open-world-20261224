// Embervale renderer: golden-hour top-down island, y-sorted procedural
// sprites, HUD with minimap + quest tracker, full map screen, title vista.

import { clamp, lerp, dist, fbm } from './rng.js';
import { WORLD, LANDMARKS, landmark, ROADS, biomeAt, heightAt } from './world.js';
import { currentQuest, questTarget } from './sim.js';

export const VIEW = { w: 1280, h: 820 };

const BIOME_COLORS = {
  deepwater: '#1d5f7a', water: '#2e86a8', sand: '#e8cf9a', grass: '#79b657',
  meadow: '#93c95e', forest: '#4e8f4a', desert: '#e3b96e', rock: '#9a8d84', snow: '#f2f0ea',
};

let islandCanvas = null;   // whole island at half scale, painted once
let mapCanvas = null;

function paintIsland(scale) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(WORLD.w * scale); c.height = Math.ceil(WORLD.h * scale);
  const ctx = c.getContext('2d');
  const step = 14;
  for (let y = 0; y < WORLD.h; y += step) {
    for (let x = 0; x < WORLD.w; x += step) {
      const b = biomeAt(x + step / 2, y + step / 2);
      ctx.fillStyle = BIOME_COLORS[b];
      ctx.fillRect(x * scale, y * scale, step * scale + 1, step * scale + 1);
      // painterly variation
      const n = fbm(x / 180, y / 180, 55);
      if (b !== 'deepwater' && b !== 'water') {
        ctx.fillStyle = n > 0.55 ? 'rgba(255,240,190,0.10)' : 'rgba(40,70,30,0.08)';
        ctx.fillRect(x * scale, y * scale, step * scale + 1, step * scale + 1);
      } else if (n > 0.62) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(x * scale, y * scale, step * scale * 0.7, 2);
      }
    }
  }
  // Roads: warm dirt with a lighter centre.
  for (const pass of [[46, '#c9a26b'], [34, '#dcbc85']]) {
    ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0] * scale;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const road of ROADS) {
      ctx.beginPath();
      road.forEach(([x, y], i) => i ? ctx.lineTo(x * scale, y * scale) : ctx.moveTo(x * scale, y * scale));
      ctx.stroke();
    }
  }
  return c;
}

export function ensureArt() {
  if (!islandCanvas) islandCanvas = paintIsland(0.5);
  if (!mapCanvas) mapCanvas = paintIsland(0.32);
  return { islandCanvas, mapCanvas };
}

// ---------- sprite helpers ----------
function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(30,40,30,0.25)';
  ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y, rx, ry, 0, 0, 6.29); ctx.fill();
}
function tree(ctx, t, sx, sy) {
  const s = t.s;
  shadow(ctx, sx, sy, 20 * s, 7 * s);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(sx - 3 * s, sy - 16 * s, 6 * s, 16 * s);
  if (t.pine) {
    const greens = ['#2f6b3c', '#35794a', '#3f8a54'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      const w = (34 - i * 8) * s, top = sy - (58 + i * 20) * s;
      ctx.beginPath();
      ctx.moveTo(sx - w / 2, top + 30 * s); ctx.lineTo(sx + w / 2, top + 30 * s);
      ctx.lineTo(sx, top); ctx.closePath(); ctx.fill();
    }
  } else {
    const cols = ['#4d9a4e', '#5cab57', '#74c168'];
    const blobs = [[0, -44, 24], [-17, -32, 17], [17, -32, 17], [0, -28, 19]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = cols[(i + (t.hue > 0.5 ? 1 : 0)) % 3];
      ctx.beginPath(); ctx.arc(sx + dx * s, sy + dy * s, r * s, 0, 6.29); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,220,150,0.35)';
    ctx.beginPath(); ctx.arc(sx - 8 * s, sy - 50 * s, 10 * s, 0, 6.29); ctx.fill();
  }
}
function rock(ctx, r, sx, sy) {
  shadow(ctx, sx, sy, 16 * r.s, 6 * r.s);
  ctx.fillStyle = '#8d8178';
  ctx.beginPath();
  ctx.moveTo(sx - 16 * r.s, sy); ctx.lineTo(sx - 8 * r.s, sy - 18 * r.s);
  ctx.lineTo(sx + 6 * r.s, sy - 24 * r.s); ctx.lineTo(sx + 16 * r.s, sy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a89a8e';
  ctx.beginPath();
  ctx.moveTo(sx - 8 * r.s, sy - 18 * r.s); ctx.lineTo(sx + 6 * r.s, sy - 24 * r.s);
  ctx.lineTo(sx + 4 * r.s, sy - 6 * r.s); ctx.lineTo(sx - 4 * r.s, sy - 6 * r.s);
  ctx.closePath(); ctx.fill();
}
function house(ctx, sx, sy, w, wall, roof) {
  shadow(ctx, sx, sy, w * 0.62, w * 0.2);
  ctx.fillStyle = wall;
  ctx.fillRect(sx - w / 2, sy - w * 0.62, w, w * 0.62);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.62, sy - w * 0.58); ctx.lineTo(sx, sy - w * 1.12);
  ctx.lineTo(sx + w * 0.62, sy - w * 0.58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3d26';
  ctx.fillRect(sx - w * 0.11, sy - w * 0.36, w * 0.22, w * 0.36);
  ctx.fillStyle = '#ffd977';
  ctx.fillRect(sx - w * 0.36, sy - w * 0.48, w * 0.16, w * 0.16);
  ctx.fillRect(sx + w * 0.2, sy - w * 0.48, w * 0.16, w * 0.16);
}
function person(ctx, sx, sy, face, walk, cloak, hat, scale = 1, swimming = false) {
  const bob = Math.abs(Math.sin(walk)) * 3 * scale;
  if (!swimming) shadow(ctx, sx, sy, 13 * scale, 5 * scale);
  const legSwing = Math.sin(walk) * 7 * scale;
  ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 5 * scale; ctx.lineCap = 'round';
  if (!swimming) {
    ctx.beginPath(); ctx.moveTo(sx, sy - 16 * scale);
    ctx.lineTo(sx + legSwing * face, sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy - 16 * scale);
    ctx.lineTo(sx - legSwing * face, sy); ctx.stroke();
  }
  // cloak
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(sx - 11 * scale, sy - 14 * scale - bob);
  ctx.quadraticCurveTo(sx - 13 * scale, sy - 38 * scale - bob, sx, sy - 40 * scale - bob);
  ctx.quadraticCurveTo(sx + 13 * scale, sy - 38 * scale - bob, sx + 11 * scale, sy - 14 * scale - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(sx - 2 * scale, sy - 38 * scale - bob, 4 * scale, 22 * scale);
  // head + hat
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(sx, sy - 46 * scale - bob, 8.5 * scale, 0, 6.29); ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(sx, sy - 51 * scale - bob, 14 * scale, 4.5 * scale, 0, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx - 8 * scale, sy - 51 * scale - bob);
  ctx.lineTo(sx + 2 * face * scale, sy - 66 * scale - bob);
  ctx.lineTo(sx + 8 * scale, sy - 51 * scale - bob);
  ctx.closePath(); ctx.fill();
  if (swimming) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(sx, sy - 8 * scale, 20 * scale, 7 * scale, 0, 0, 6.29); ctx.stroke();
  }
}
function animal(ctx, a, sx, sy) {
  shadow(ctx, sx, sy, 15, 5);
  const bob = Math.abs(Math.sin(a.walk)) * 2;
  ctx.fillStyle = a.kind === 'sheep' ? '#f4efe4' : '#b07a4a';
  ctx.beginPath(); ctx.ellipse(sx, sy - 14 - bob, 17, 11, 0, 0, 6.29); ctx.fill();
  if (a.kind === 'sheep') {
    for (const [dx, dy] of [[-10, -20], [0, -24], [10, -20], [-5, -14], [6, -14]]) {
      ctx.beginPath(); ctx.arc(sx + dx, sy + dy - bob, 8, 0, 6.29); ctx.fill();
    }
  }
  ctx.fillStyle = a.kind === 'sheep' ? '#6b5a4a' : '#8f5f36';
  ctx.beginPath(); ctx.arc(sx + 17 * a.face, sy - 20 - bob, 7, 0, 6.29); ctx.fill();
  if (a.kind === 'deer') {
    ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx + 15 * a.face, sy - 26 - bob); ctx.lineTo(sx + 10 * a.face, sy - 38 - bob);
    ctx.moveTo(sx + 19 * a.face, sy - 26 - bob); ctx.lineTo(sx + 22 * a.face, sy - 38 - bob);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (const dx of [-10, 10]) {
    ctx.beginPath(); ctx.moveTo(sx + dx, sy - 8); ctx.lineTo(sx + dx, sy); ctx.stroke();
  }
}
function cartDraw(ctx, cart, sx, sy, occupied, playerFace, time) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(cart.angle);
  ctx.fillStyle = 'rgba(30,40,30,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 6, 40, 18, 0, 0, 6.29); ctx.fill();
  // wheels
  ctx.fillStyle = '#4a3826';
  for (const [dx, dy] of [[-24, -20], [24, -20], [-24, 20], [24, 20]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 10, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c9a26b'; ctx.beginPath(); ctx.arc(dx, dy, 4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4a3826';
  }
  // body
  ctx.fillStyle = '#a8542f';
  ctx.beginPath(); ctx.roundRect(-36, -20, 72, 40, 10); ctx.fill();
  ctx.fillStyle = '#c46a3a';
  ctx.beginPath(); ctx.roundRect(-36, -20, 72, 16, 8); ctx.fill();
  ctx.fillStyle = '#7a3d20';
  ctx.beginPath(); ctx.roundRect(-14, -14, 30, 28, 6); ctx.fill(); // seat well
  // sail mast + sail (the wind-cart!)
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(18, -64); ctx.stroke();
  const flutter = Math.sin(time * 6) * 4;
  ctx.fillStyle = '#f6ead2';
  ctx.beginPath();
  ctx.moveTo(18, -64); ctx.quadraticCurveTo(-16 + flutter, -46, -26 + flutter, -16);
  ctx.lineTo(18, -16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d95f43';
  ctx.beginPath();
  ctx.moveTo(18, -64); ctx.quadraticCurveTo(2 + flutter, -52, -6 + flutter, -40);
  ctx.lineTo(18, -40); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (occupied) person(ctx, sx - 4, sy - 6, playerFace, 0, '#2e7d6b', '#e8b64c', 0.95);
}

// ---------- landmark buildings ----------
function landmarkDraw(ctx, l, sx, sy, time, beaconLit) {
  if (l.kind === 'village' || l.kind === 'harbor') {
    const houses = l.kind === 'village'
      ? [[-150, -60, 86, '#f3e2c2', '#b8542f'], [-40, -110, 96, '#f7ecd4', '#8c4a6b'],
         [90, -70, 82, '#efe0bd', '#2e7d6b'], [-170, 60, 78, '#f7ecd4', '#c46a3a'],
         [150, 40, 88, '#f3e2c2', '#7a4a8c'], [30, -20, 70, '#efe0bd', '#b8542f']]
      : [[-120, -40, 84, '#e8f0f2', '#2e6f8e'], [40, -80, 92, '#f3e2c2', '#b8542f'],
         [150, 10, 78, '#e8f0f2', '#3f7a4e'], [-60, 70, 74, '#f7ecd4', '#8c4a6b']];
    for (const [dx, dy, w, wall, roof] of houses) house(ctx, sx + dx, sy + dy, w, wall, roof);
    // well / fountain at the square
    ctx.fillStyle = '#9a8d84';
    ctx.beginPath(); ctx.ellipse(sx, sy + 46, 30, 13, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#57b6d9';
    ctx.beginPath(); ctx.ellipse(sx, sy + 43, 24, 10, 0, 0, 6.29); ctx.fill();
    if (l.kind === 'harbor') { // boats
      for (const [dx, dy] of [[-40, 190], [120, 215]]) {
        ctx.fillStyle = '#8c5a2e';
        ctx.beginPath();
        ctx.moveTo(sx + dx - 42, sy + dy); ctx.lineTo(sx + dx + 42, sy + dy);
        ctx.lineTo(sx + dx + 26, sy + dy + 20); ctx.lineTo(sx + dx - 26, sy + dy + 20);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sx + dx, sy + dy); ctx.lineTo(sx + dx, sy + dy - 62); ctx.stroke();
        ctx.fillStyle = '#f6ead2';
        ctx.beginPath();
        ctx.moveTo(sx + dx, sy + dy - 62); ctx.lineTo(sx + dx + 34, sy + dy - 8);
        ctx.lineTo(sx + dx, sy + dy - 8); ctx.closePath(); ctx.fill();
      }
    }
  } else if (l.kind === 'lighthouse') {
    shadow(ctx, sx, sy, 44, 14);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e8e2d4' : '#d95f43';
      const w = 62 - i * 6, y0 = sy - i * 44;
      ctx.beginPath();
      ctx.moveTo(sx - w / 2, y0); ctx.lineTo(sx + w / 2, y0);
      ctx.lineTo(sx + (w - 6) / 2, y0 - 44); ctx.lineTo(sx - (w - 6) / 2, y0 - 44);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#3a3f4a';
    ctx.fillRect(sx - 24, sy - 248, 48, 14);
    ctx.fillStyle = '#ffd977';
    ctx.beginPath(); ctx.arc(sx, sy - 262, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    ctx.moveTo(sx - 24, sy - 276); ctx.lineTo(sx, sy - 302); ctx.lineTo(sx + 24, sy - 276);
    ctx.closePath(); ctx.fill();
    // rotating beam
    const a = time * 0.5;
    const grad = ctx.createRadialGradient(sx, sy - 262, 10, sx, sy - 262, 330);
    grad.addColorStop(0, 'rgba(255,225,150,0.35)'); grad.addColorStop(1, 'rgba(255,225,150,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(sx, sy - 262);
    ctx.arc(sx, sy - 262, 330, a - 0.16, a + 0.16); ctx.closePath(); ctx.fill();
    house(ctx, sx + 95, sy + 30, 74, '#f7ecd4', '#2e6f8e');
  } else if (l.kind === 'castle') {
    shadow(ctx, sx, sy, 130, 30);
    ctx.fillStyle = '#b8ab9c';
    ctx.fillRect(sx - 105, sy - 130, 210, 130);                    // keep wall
    ctx.fillStyle = '#a3968a';
    for (let i = 0; i < 7; i++) ctx.fillRect(sx - 105 + i * 32, sy - 148, 18, 20);
    for (const dx of [-105, 105]) {                                 // towers
      ctx.fillStyle = '#c2b4a4';
      ctx.fillRect(sx + dx - 30, sy - 215, 60, 215);
      ctx.fillStyle = '#5a6b9c';
      ctx.beginPath();
      ctx.moveTo(sx + dx - 40, sy - 215); ctx.lineTo(sx + dx, sy - 282);
      ctx.lineTo(sx + dx + 40, sy - 215); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d95f43';
      const fl = Math.sin(time * 5 + dx) * 4;
      ctx.beginPath();
      ctx.moveTo(sx + dx, sy - 282); ctx.lineTo(sx + dx + 30, sy - 272 + fl);
      ctx.lineTo(sx + dx, sy - 262); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#4a3826';                                      // gate
    ctx.beginPath();
    ctx.moveTo(sx - 26, sy); ctx.lineTo(sx - 26, sy - 58);
    ctx.quadraticCurveTo(sx, sy - 84, sx + 26, sy - 58); ctx.lineTo(sx + 26, sy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd977';
    for (const [dx, dy] of [[-70, -95], [0, -110], [70, -95], [-105, -170], [105, -170]]) {
      ctx.fillRect(sx + dx - 6, sy + dy, 12, 18);
    }
  } else if (l.kind === 'windmill') {
    shadow(ctx, sx, sy, 46, 14);
    ctx.fillStyle = '#e8dcc4';
    ctx.beginPath();
    ctx.moveTo(sx - 38, sy); ctx.lineTo(sx - 24, sy - 150);
    ctx.lineTo(sx + 24, sy - 150); ctx.lineTo(sx + 38, sy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8c5a2e';
    ctx.beginPath();
    ctx.moveTo(sx - 32, sy - 148); ctx.lineTo(sx, sy - 192); ctx.lineTo(sx + 32, sy - 148);
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(sx, sy - 158); ctx.rotate(time * 0.7);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#f6ead2';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(14, -16); ctx.lineTo(88, -26); ctx.lineTo(88, -4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8c5a2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(90, -14); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#5a3d26'; ctx.fillRect(sx - 11, sy - 42, 22, 42);
    house(ctx, sx + 105, sy + 36, 72, '#f3e2c2', '#b8542f');
  } else if (l.kind === 'shrine') {
    shadow(ctx, sx, sy, 90, 22);
    ctx.fillStyle = '#d9c9a8';
    ctx.fillRect(sx - 95, sy - 26, 190, 26);
    ctx.fillRect(sx - 75, sy - 48, 150, 24);
    for (const dx of [-62, -21, 21, 62]) {
      ctx.fillStyle = '#efe3c8'; ctx.fillRect(sx + dx - 9, sy - 138, 18, 92);
      ctx.fillStyle = '#c9a86b'; ctx.fillRect(sx + dx - 13, sy - 148, 26, 12);
    }
    ctx.fillStyle = '#c9a86b';
    ctx.beginPath();
    ctx.moveTo(sx - 98, sy - 146); ctx.lineTo(sx, sy - 196); ctx.lineTo(sx + 98, sy - 146);
    ctx.closePath(); ctx.fill();
    // beacon flame
    const fl = 1 + Math.sin(time * 9) * 0.15;
    ctx.fillStyle = beaconLit ? '#ffb84c' : '#8d8178';
    ctx.beginPath(); ctx.ellipse(sx, sy - 78, 15 * fl, 26 * fl, 0, 0, 6.29); ctx.fill();
    if (beaconLit) {
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.ellipse(sx, sy - 72, 8, 15 * fl, 0, 0, 6.29); ctx.fill();
      const grad = ctx.createRadialGradient(sx, sy - 78, 8, sx, sy - 78, 190);
      grad.addColorStop(0, 'rgba(255,190,90,0.4)'); grad.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(sx, sy - 78, 190, 0, 6.29); ctx.fill();
    }
  } else if (l.kind === 'peak') {
    ctx.fillStyle = '#8d9bb0';
    ctx.beginPath();
    ctx.moveTo(sx - 210, sy + 90); ctx.lineTo(sx, sy - 230); ctx.lineTo(sx + 210, sy + 90);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7b6c9';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 230); ctx.lineTo(sx + 210, sy + 90); ctx.lineTo(sx + 40, sy + 90);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(sx - 62, sy - 138); ctx.lineTo(sx, sy - 230); ctx.lineTo(sx + 62, sy - 138);
    ctx.lineTo(sx + 28, sy - 152); ctx.lineTo(sx, sy - 132); ctx.lineTo(sx - 30, sy - 154);
    ctx.closePath(); ctx.fill();
  }
}

function label(ctx, text, sx, sy, size = 19) {
  ctx.font = `700 ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = 'rgba(38,32,24,0.55)';
  ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - size - 8, w, size + 13, 9); ctx.fill();
  ctx.fillStyle = '#fdf3d8';
  ctx.fillText(text, sx, sy);
}

// ---------- main scene ----------
export function draw(ctx, g, cam) {
  const { islandCanvas } = ensureArt();
  const { w, h } = VIEW;
  // sea backdrop + island slice
  ctx.fillStyle = '#1d5f7a'; ctx.fillRect(0, 0, w, h);
  const srcX = (cam.x - w / 2) * 0.5, srcY = (cam.y - h / 2) * 0.5;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(islandCanvas, srcX, srcY, w * 0.5, h * 0.5, 0, 0, w, h);
  const toScreen = (x, y) => [x - cam.x + w / 2, y - cam.y + h / 2];
  const inView = (x, y, m = 260) => Math.abs(x - cam.x) < w / 2 + m && Math.abs(y - cam.y) < h / 2 + m;

  // sparkles on water + drifting cloud shadows
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 40; i++) {
    const wx = cam.x - w / 2 + ((i * 397 + Math.floor(g.time * 2) * 53) % w);
    const wy = cam.y - h / 2 + ((i * 281) % h);
    if (heightAt(wx, wy) < 0.015) {
      const [sx, sy] = toScreen(wx, wy);
      ctx.fillRect(sx, sy, 9, 2.5);
    }
  }

  // collectibles
  for (const c of g.coins) {
    if (c.taken || !inView(c.x, c.y, 40)) continue;
    const [sx, sy] = toScreen(c.x, c.y);
    const bob = Math.sin(g.time * 4 + c.x) * 3;
    ctx.fillStyle = '#f7c948';
    ctx.beginPath(); ctx.arc(sx, sy - 12 + bob, 9, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(sx - 2, sy - 15 + bob, 3.5, 0, 6.29); ctx.fill();
  }
  const q = currentQuest(g);
  if (q && q.kind === 'collect') {
    for (const s of g.shards) {
      if (s.taken || !inView(s.x, s.y, 80)) continue;
      const [sx, sy] = toScreen(s.x, s.y);
      const bob = Math.sin(g.time * 3 + s.y) * 5;
      const grad = ctx.createRadialGradient(sx, sy - 26 + bob, 2, sx, sy - 26 + bob, 44);
      grad.addColorStop(0, 'rgba(255,215,110,0.75)'); grad.addColorStop(1, 'rgba(255,215,110,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(sx, sy - 26 + bob, 44, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffd75e';
      ctx.save(); ctx.translate(sx, sy - 26 + bob); ctx.rotate(g.time * 1.6);
      ctx.beginPath();
      ctx.moveTo(0, -17); ctx.lineTo(11, 0); ctx.lineTo(0, 17); ctx.lineTo(-11, 0);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }

  // y-sorted sprites
  const sprites = [];
  for (const t of g.trees) if (inView(t.x, t.y)) sprites.push({ y: t.y, f: () => { const [sx, sy] = toScreen(t.x, t.y); tree(ctx, t, sx, sy); } });
  for (const r of g.rocks) if (inView(r.x, r.y)) sprites.push({ y: r.y, f: () => { const [sx, sy] = toScreen(r.x, r.y); rock(ctx, r, sx, sy); } });
  for (const l of LANDMARKS) {
    if (l.kind === 'lake' || l.kind === 'forest') continue;
    if (inView(l.x, l.y, 420)) {
      sprites.push({ y: l.y + 60, f: () => {
        const [sx, sy] = toScreen(l.x, l.y);
        landmarkDraw(ctx, l, sx, sy, g.time, g.questIndex > 3);
      } });
    }
  }
  for (const a of g.animals) if (inView(a.x, a.y)) sprites.push({ y: a.y, f: () => { const [sx, sy] = toScreen(a.x, a.y); animal(ctx, a, sx, sy); } });
  for (const n of g.npcs) if (inView(n.x, n.y)) sprites.push({ y: n.y, f: () => {
    const [sx, sy] = toScreen(n.x, n.y);
    person(ctx, sx, sy, n.face, n.walk, n.hue, '#e8dcc4', 0.95);
    label(ctx, n.name, sx, sy - 78, 15);
  } });
  sprites.push({ y: g.cart.y + 4, f: () => {
    const [sx, sy] = toScreen(g.cart.x, g.cart.y);
    cartDraw(ctx, g.cart, sx, sy, g.cart.occupied, g.player.face, g.time);
  } });
  if (!g.cart.occupied) {
    sprites.push({ y: g.player.y + 6, f: () => {
      const [sx, sy] = toScreen(g.player.x, g.player.y);
      person(ctx, sx, sy, g.player.face, g.player.walk, '#2e7d6b', '#e8b64c', 1.08, g.player.swimming);
    } });
  }
  sprites.sort((a, b) => a.y - b.y).forEach((s) => s.f());

  // landmark name labels for nearby places
  for (const l of LANDMARKS) {
    if (!inView(l.x, l.y, 120)) continue;
    const [sx, sy] = toScreen(l.x, l.y);
    const dy = l.kind === 'lighthouse' ? -330 : l.kind === 'castle' ? -310 :
               l.kind === 'peak' ? -262 : l.kind === 'windmill' ? -225 :
               l.kind === 'shrine' ? -228 : -168;
    label(ctx, l.name, sx, sy + dy, 20);
  }

  // quest target beacon + edge arrow
  const target = questTarget(g);
  if (target && g.mode === 'play') {
    const [tx, ty] = toScreen(target.x, target.y);
    if (tx > -60 && tx < w + 60 && ty > -60 && ty < h + 60) {
      const pulse = 26 + Math.sin(g.time * 4) * 6;
      ctx.strokeStyle = 'rgba(255,215,94,0.9)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(tx, ty - 30, pulse, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      ctx.moveTo(tx - 11, ty - 92 + Math.sin(g.time * 4) * 5);
      ctx.lineTo(tx + 11, ty - 92 + Math.sin(g.time * 4) * 5);
      ctx.lineTo(tx, ty - 72 + Math.sin(g.time * 4) * 5);
      ctx.closePath(); ctx.fill();
    } else {
      const ang = Math.atan2(ty - h / 2, tx - w / 2);
      const ex = w / 2 + Math.cos(ang) * (w / 2 - 90);
      const ey = h / 2 + Math.sin(ang) * (h / 2 - 90);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      ctx.moveTo(22, 0); ctx.lineTo(-12, -14); ctx.lineTo(-12, 14);
      ctx.closePath(); ctx.fill(); ctx.restore();
      const d = Math.round(dist(g.player.x, g.player.y, target.x, target.y) / 10);
      label(ctx, `${target.label} · ${d}m`, ex, ey + 44, 16);
    }
  }

  // golden-hour wash + vignette
  const wash = ctx.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, 'rgba(255,170,90,0.10)');
  wash.addColorStop(0.6, 'rgba(255,140,80,0.03)');
  wash.addColorStop(1, 'rgba(60,40,90,0.12)');
  ctx.fillStyle = wash; ctx.fillRect(0, 0, w, h);
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(30,20,40,0.32)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
}

// ---------- HUD / minimap / map / title ----------
function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(34,30,24,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(253,243,216,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

export function drawMinimap(ctx, g, x, y, size) {
  const { mapCanvas } = ensureArt();
  panel(ctx, x - 8, y - 8, size + 16, size * (WORLD.h / WORLD.w) + 16);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size * (WORLD.h / WORLD.w), 8); ctx.clip();
  ctx.drawImage(mapCanvas, x, y, size, size * (WORLD.h / WORLD.w));
  const sx = (wx) => x + (wx / WORLD.w) * size;
  const sy = (wy) => y + (wy / WORLD.h) * size * (WORLD.h / WORLD.w);
  // quest route
  const target = questTarget(g);
  if (target) {
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(sx(g.player.x), sy(g.player.y));
    ctx.lineTo(sx(target.x), sy(target.y));
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.arc(sx(target.x), sy(target.y), 5, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const l of LANDMARKS) {
    ctx.beginPath(); ctx.arc(sx(l.x), sy(l.y), 2.6, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#ff5f43';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx(g.player.x), sy(g.player.y), 5.5, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, g) {
  const { w, h } = VIEW;
  const p = g.player;
  // hearts + coins + stamina
  panel(ctx, 18, 16, 232, 64);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < p.hp ? '#e8506b' : 'rgba(255,255,255,0.25)';
    const hx = 44 + i * 30, hy = 40;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 10);
    ctx.bezierCurveTo(hx - 13, hy - 4, hx - 6, hy - 15, hx, hy - 6);
    ctx.bezierCurveTo(hx + 6, hy - 15, hx + 13, hy - 4, hx, hy + 10);
    ctx.fill();
  }
  ctx.fillStyle = '#f7c948';
  ctx.beginPath(); ctx.arc(206, 38, 10, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fdf3d8'; ctx.font = '700 21px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(String(p.coins), 222, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.roundRect(32, 60, 150, 8, 4); ctx.fill();
  ctx.fillStyle = '#8fd45e';
  ctx.beginPath(); ctx.roundRect(32, 60, 150 * p.stamina, 8, 4); ctx.fill();

  // quest tracker
  const q = currentQuest(g);
  if (q) {
    const target = questTarget(g);
    const d = target ? Math.round(dist(p.x, p.y, target.x, target.y) / 10) : 0;
    panel(ctx, 18, 94, 372, 92);
    ctx.fillStyle = '#ffd75e'; ctx.font = '700 15px Georgia, serif';
    ctx.fillText(`QUEST ${g.questIndex + 1} OF 5`, 36, 120);
    ctx.fillStyle = '#fdf3d8'; ctx.font = '700 23px Georgia, serif';
    ctx.fillText(q.title, 36, 148);
    ctx.font = '17px Georgia, serif'; ctx.fillStyle = 'rgba(253,243,216,0.88)';
    const extra = q.kind === 'collect' ? `  (${p.shards}/${q.count})` : '';
    ctx.fillText(`${q.text}${extra}`, 36, 173);
    if (target) {
      ctx.fillStyle = '#ffd75e'; ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'right';
      ctx.fillText(`${d}m`, 374, 120); ctx.textAlign = 'left';
    }
  }

  // compass
  panel(ctx, w / 2 - 150, 16, 300, 40, 20);
  ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
  const dirs = ['W', 'NW', 'N', 'NE', 'E'];
  dirs.forEach((d, i) => {
    ctx.fillStyle = d === 'N' ? '#ffd75e' : 'rgba(253,243,216,0.75)';
    ctx.fillText(d, w / 2 - 110 + i * 55, 43);
  });
  ctx.textAlign = 'left';

  drawMinimap(ctx, g, w - 258, 24, 234);

  // interact prompt
  if (!g.cart.occupied && dist(p.x, p.y, g.cart.x, g.cart.y) < 78) {
    label(ctx, 'E — ride the wind-cart', w / 2, h - 96, 20);
  } else if (g.cart.occupied) {
    label(ctx, 'W/S drive · A/D steer · E step off', w / 2, h - 96, 18);
  }
  // controls hint
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = 'rgba(253,243,216,0.8)';
  ctx.fillText('WASD move · Shift sprint · E cart · M map · P pause', 22, h - 22);
  ctx.textAlign = 'right';
  ctx.fillText('EMBERVALE', w - 22, h - 22);
  ctx.textAlign = 'left';

  if (g.bannerT > 0 && g.banner) {
    const a = clamp(g.bannerT, 0, 1);
    ctx.globalAlpha = a;
    panel(ctx, w / 2 - 270, 200, 540, 86, 16);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd75e'; ctx.font = '700 17px Georgia, serif';
    ctx.fillText(g.banner.title.toUpperCase(), w / 2, 232);
    ctx.fillStyle = '#fdf3d8'; ctx.font = '700 27px Georgia, serif';
    ctx.fillText(g.banner.text, w / 2, 268);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

export function drawMap(ctx, g) {
  const { w, h } = VIEW;
  const { mapCanvas } = ensureArt();
  ctx.fillStyle = '#e9dcbc'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#b89a68'; ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, w - 52, h - 52);
  const mh = h - 236, mw = mh * (WORLD.w / WORLD.h);
  const mx = (w - mw) / 2, my = 92;
  ctx.save();
  ctx.shadowColor = 'rgba(60,45,20,0.35)'; ctx.shadowBlur = 18;
  ctx.drawImage(mapCanvas, mx, my, mw, mh);
  ctx.restore();
  const sx = (wx) => mx + (wx / WORLD.w) * mw;
  const sy = (wy) => my + (wy / WORLD.h) * mh;
  // quest route
  const target = questTarget(g);
  if (target) {
    ctx.strokeStyle = '#c43d2a'; ctx.lineWidth = 3.5; ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(sx(g.player.x), sy(g.player.y));
    ctx.quadraticCurveTo(
      sx((g.player.x + target.x) / 2), sy(Math.min(g.player.y, target.y) - 160),
      sx(target.x), sy(target.y));
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#c43d2a';
    ctx.beginPath(); ctx.arc(sx(target.x), sy(target.y), 9, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(sx(target.x), sy(target.y), 9, 0, 6.29); ctx.stroke();
  }
  // landmark icons + labels
  ctx.textAlign = 'center';
  for (const l of LANDMARKS) {
    const x = sx(l.x), y = sy(l.y);
    ctx.fillStyle = '#4a3826';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.29); ctx.fill();
    ctx.font = '700 21px Georgia, serif';
    ctx.fillStyle = 'rgba(253,246,224,0.85)';
    const tw = ctx.measureText(l.name).width + 16;
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 42, tw, 28, 8); ctx.fill();
    ctx.fillStyle = '#4a3826';
    ctx.fillText(l.name, x, y - 21);
  }
  // player
  ctx.fillStyle = '#ff5f43'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sx(g.player.x), sy(g.player.y), 10, 0, 6.29); ctx.fill(); ctx.stroke();
  label(ctx, 'You', sx(g.player.x), sy(g.player.y) + 38, 17);

  ctx.fillStyle = '#4a3826'; ctx.textAlign = 'center';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('Map of Embervale', w / 2, 72);
  const q = currentQuest(g);
  ctx.font = '20px Georgia, serif';
  ctx.fillText(q ? `Quest: ${q.title} — ${q.text}` : 'All quests complete', w / 2, my + mh + 46);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = 'rgba(74,56,38,0.75)';
  ctx.fillText('M or Esc — back to the island', w / 2, h - 40);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, g) {
  const { w, h } = VIEW;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(40,30,60,0.42)');
  grad.addColorStop(0.55, 'rgba(40,30,60,0.08)');
  grad.addColorStop(1, 'rgba(40,30,60,0.5)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.font = '700 104px Georgia, serif';
  ctx.fillText('EMBERVALE', w / 2 + 4, 168);
  ctx.fillStyle = '#fdf3d8';
  ctx.fillText('EMBERVALE', w / 2, 164);
  ctx.font = 'italic 30px Georgia, serif'; ctx.fillStyle = '#ffd75e';
  ctx.fillText('— the sunken crown awaits —', w / 2, 214);
  ctx.font = '21px Georgia, serif'; ctx.fillStyle = 'rgba(253,243,216,0.95)';
  ctx.fillText('Cross one island on foot and by wind-cart: five quests, nine landmarks,', w / 2, h - 196);
  ctx.fillText('from Gullspire Light to the Sunshrine beacon.', w / 2, h - 166);
  panel(ctx, w / 2 - 330, h - 140, 660, 104, 16);
  ctx.fillStyle = '#fdf3d8'; ctx.font = '700 24px Georgia, serif';
  ctx.fillText('Press Enter to explore', w / 2, h - 98);
  ctx.font = '18px Georgia, serif'; ctx.fillStyle = 'rgba(253,243,216,0.85)';
  ctx.fillText('WASD / arrows move · Shift sprint · E wind-cart · M map · P pause · sound Mute: 0', w / 2, h - 62);
  ctx.textAlign = 'left';
}

export function drawDone(ctx, g) {
  const { w, h } = VIEW;
  ctx.fillStyle = 'rgba(30,24,44,0.55)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 330, h / 2 - 170, 660, 340, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd75e'; ctx.font = '700 20px Georgia, serif';
  ctx.fillText('ALL FIVE QUESTS COMPLETE', w / 2, h / 2 - 104);
  ctx.fillStyle = '#fdf3d8'; ctx.font = '700 52px Georgia, serif';
  ctx.fillText('The Crown Shines Again', w / 2, h / 2 - 44);
  ctx.font = '22px Georgia, serif';
  ctx.fillText(`Coins gathered: ${g.player.coins}   ·   Sun shards: ${g.player.shards}/5`, w / 2, h / 2 + 14);
  ctx.fillText('Embervale is yours to keep exploring.', w / 2, h / 2 + 52);
  ctx.font = '700 22px Georgia, serif'; ctx.fillStyle = '#ffd75e';
  ctx.fillText('Enter — keep exploring    R — new journey', w / 2, h / 2 + 116);
  ctx.textAlign = 'left';
}

export function drawPause(ctx) {
  const { w, h } = VIEW;
  ctx.fillStyle = 'rgba(30,24,44,0.5)'; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fdf3d8'; ctx.font = '700 54px Georgia, serif';
  ctx.fillText('Paused', w / 2, h / 2 - 10);
  ctx.font = '21px Georgia, serif';
  ctx.fillText('P or Esc — resume · M — map', w / 2, h / 2 + 38);
  ctx.textAlign = 'left';
}
