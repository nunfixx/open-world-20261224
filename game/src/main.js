// Embervale shell: game loop, camera, mode switching, sound hooks.

import { createGame, step } from './sim.js';
import { draw, drawHud, drawMap, drawTitle, drawDone, drawPause, ensureArt } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';
import { landmark } from './world.js';
import { clamp, lerp } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 42);
const shot = params.get('shot');

let g = createGame(seed);
ensureArt();
const input = createInput();
let cam = { x: g.player.x, y: g.player.y };
let stagedCam = null;
if (shot) {
  stagedCam = stageShot(g, shot);
  if (stagedCam) cam = { ...stagedCam };
}

let last = performance.now();
let stepAcc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;

  if (input.take('mute')) sfx.toggleMute();

  if (g.mode === 'title') {
    g.time += dt;
    if (!shot) {
      const v = landmark('village');
      cam.x = v.x - 330 + Math.sin(g.time * 0.07) * 260;
      cam.y = v.y - 40 + Math.cos(g.time * 0.05) * 120;
    }
    if (input.take('enter')) { g.mode = 'play'; sfx.unlock(); }
    input.clearPressed();
    draw(ctx, g, cam);
    drawTitle(ctx, g);
    return;
  }
  if (g.mode === 'map') {
    if (input.take('map') || input.take('escape') || input.take('enter')) g.mode = 'play';
    input.clearPressed();
    drawMap(ctx, g);
    return;
  }
  if (g.mode === 'pause') {
    if (input.take('pause') || input.take('escape')) g.mode = 'play';
    if (input.take('map')) g.mode = 'map';
    input.clearPressed();
    draw(ctx, g, cam); drawHud(ctx, g); drawPause(ctx);
    return;
  }
  if (g.mode === 'done') {
    if (input.take('enter')) g.mode = 'play';
    if (input.take('restart')) { g = createGame(seed); g.mode = 'play'; }
    input.clearPressed();
    draw(ctx, g, cam); drawHud(ctx, g); drawDone(ctx, g);
    return;
  }

  // play
  if (input.take('map')) { g.mode = 'map'; input.clearPressed(); drawMap(ctx, g); return; }
  if (input.take('pause') || input.take('escape')) { g.mode = 'pause'; input.clearPressed(); return; }
  const axis = input.axis();
  const interact = input.take('interact');
  input.clearPressed();
  if (!shot) {
    step(g, { ...axis, interact }, dt);
    for (const e of g.events.splice(0)) {
      if (e.type === 'coin') sfx.coin();
      else if (e.type === 'shard') sfx.shard();
      else if (e.type === 'quest') sfx.quest();
      else if (e.type === 'win') sfx.win();
      else if (e.type === 'enter-cart' || e.type === 'exit-cart') sfx.cart();
    }
    stepAcc += dt;
    if ((axis.x || axis.y) && !g.cart.occupied && stepAcc > 0.34) { sfx.step(); stepAcc = 0; }
    const look = g.cart.occupied ? 90 : 30;
    cam.x = lerp(cam.x, g.player.x + axis.x * look, 1 - Math.pow(0.001, dt));
    cam.y = lerp(cam.y, g.player.y + axis.y * look - 30, 1 - Math.pow(0.001, dt));
  }
  draw(ctx, g, cam);
  drawHud(ctx, g);
}
requestAnimationFrame(frame);
addEventListener('pointerdown', () => sfx.unlock(), { once: true });
addEventListener('keydown', () => sfx.unlock(), { once: true });
