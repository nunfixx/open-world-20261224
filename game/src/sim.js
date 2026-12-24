// Embervale simulation: movement, the wind-cart, quests, collectibles,
// wandering NPCs and animals. Pure logic — no DOM, fully play-testable.

import { makeRng, clamp, dist } from './rng.js';
import { WORLD, LANDMARKS, landmark, QUESTS, NPCS, heightAt, biomeAt, isWater, onRoad } from './world.js';

export function createGame(seed = 42) {
  const rng = makeRng(seed);
  const village = landmark('village');

  // Sun shards for quest 2, scattered through Whisperwood.
  const forest = landmark('forest');
  const shards = [];
  while (shards.length < 5) {
    const x = forest.x + rng.range(-330, 330), y = forest.y + rng.range(-280, 280);
    if (heightAt(x, y) > 0.08 && shards.every((s) => dist(x, y, s.x, s.y) > 150)) {
      shards.push({ x, y, taken: false });
    }
  }
  // Coins sprinkled along roads and shores for explorers.
  const coins = [];
  let guard = 0;
  while (coins.length < 60 && guard++ < 4000) {
    const x = rng.range(250, WORLD.w - 250), y = rng.range(250, WORLD.h - 250);
    if (heightAt(x, y) > 0.05 && (onRoad(x, y) || rng.next() < 0.3)) {
      coins.push({ x, y, taken: false });
    }
  }
  // Trees and rocks: decoration the renderer draws, collision-lite.
  const trees = [], rocks = [];
  guard = 0;
  while (trees.length < 520 && guard++ < 20000) {
    const x = rng.range(120, WORLD.w - 120), y = rng.range(120, WORLD.h - 120);
    const b = biomeAt(x, y);
    if ((b === 'forest' || b === 'grass' || b === 'meadow') && !onRoad(x, y) &&
        LANDMARKS.every((l) => dist(x, y, l.x, l.y) > 130) &&
        shards.every((s) => dist(x, y, s.x, s.y) > 85)) {
      trees.push({ x, y, s: rng.range(0.75, 1.35), pine: b === 'forest' || rng.next() < 0.4, hue: rng.next() });
    }
  }
  guard = 0;
  while (rocks.length < 130 && guard++ < 8000) {
    const x = rng.range(120, WORLD.w - 120), y = rng.range(120, WORLD.h - 120);
    const b = biomeAt(x, y);
    if ((b === 'rock' || b === 'desert' || b === 'snow' || b === 'sand') && !onRoad(x, y)) {
      rocks.push({ x, y, s: rng.range(0.6, 1.6), rot: rng.range(0, 6.28) });
    }
  }

  const npcs = NPCS.map((n) => {
    const home = landmark(n.home);
    return { ...n, x: home.x + n.dx, y: home.y + n.dy, tx: home.x + n.dx, ty: home.y + n.dy,
             wait: rng.range(0, 3), face: 1, walk: 0 };
  });
  const animals = [];
  for (let i = 0; i < 26; i++) {
    const x = rng.range(500, WORLD.w - 500), y = rng.range(500, WORLD.h - 500);
    if (heightAt(x, y) > 0.08) {
      animals.push({ x, y, tx: x, ty: y, wait: rng.range(0, 4), face: 1,
                     kind: rng.next() < 0.55 ? 'sheep' : 'deer', walk: 0 });
    }
  }

  return {
    seed, time: 0, mode: 'title', // title | play | map | pause | done
    player: {
      x: village.x - 60, y: village.y + 150, vx: 0, vy: 0, face: 1, walk: 0,
      hp: 5, stamina: 1, coins: 0, shards: 0, swimming: false,
    },
    cart: { x: village.x + 130, y: village.y + 95, angle: -0.5, speed: 0, occupied: false },
    questIndex: 0, questDone: false, banner: null, bannerT: 0,
    shards, coins, trees, rocks, npcs, animals,
    events: [], // {type, ...} drained by the shell for sound/toasts
    rngState: rng,
  };
}

export const currentQuest = (g) => (g.questIndex < QUESTS.length ? QUESTS[g.questIndex] : null);

export function questTarget(g) {
  const q = currentQuest(g);
  if (!q) return null;
  if (q.kind === 'collect') {
    const left = g.shards.filter((s) => !s.taken);
    if (left.length) {
      left.sort((a, b) => dist(g.player.x, g.player.y, a.x, a.y) - dist(g.player.x, g.player.y, b.x, b.y));
      return { x: left[0].x, y: left[0].y, label: 'Sun shard' };
    }
  }
  const l = landmark(q.target);
  return { x: l.x, y: l.y, label: l.name };
}

function completeQuest(g) {
  const q = currentQuest(g);
  if (!q) return;
  g.player.coins += q.reward;
  g.events.push({ type: 'quest', title: q.title, reward: q.reward });
  g.banner = { title: 'Quest complete', text: `${q.title}  ·  +${q.reward} coins` };
  g.bannerT = 4;
  g.questIndex++;
  if (g.questIndex >= QUESTS.length) {
    g.questDone = true;
    g.mode = 'done';
    g.events.push({ type: 'win' });
  }
}

// input: {x, y} move vector in [-1,1], sprint, interact (edge), 
export function step(g, input, dt) {
  g.time += dt;
  if (g.bannerT > 0) g.bannerT -= dt;
  const p = g.player, cart = g.cart;

  if (input.interact) {
    if (cart.occupied) {
      cart.occupied = false;
      p.x = cart.x + Math.cos(cart.angle + Math.PI / 2) * 46;
      p.y = cart.y + Math.sin(cart.angle + Math.PI / 2) * 46;
      g.events.push({ type: 'exit-cart' });
    } else if (dist(p.x, p.y, cart.x, cart.y) < 78) {
      cart.occupied = true;
      g.events.push({ type: 'enter-cart' });
    }
  }

  if (cart.occupied) {
    const throttle = -input.y;                       // up = forward
    const steer = input.x;
    const road = onRoad(cart.x, cart.y);
    const top = road ? 430 : 235;
    cart.speed += throttle * 340 * dt;
    cart.speed -= cart.speed * (throttle === 0 ? 0.9 : 0.25) * dt;
    cart.speed = clamp(cart.speed, -120, top);
    if (Math.abs(cart.speed) > 4) {
      cart.angle += steer * 1.9 * dt * Math.sign(cart.speed) * clamp(Math.abs(cart.speed) / 160, 0.35, 1);
    }
    const nx = cart.x + Math.cos(cart.angle) * cart.speed * dt;
    const ny = cart.y + Math.sin(cart.angle) * cart.speed * dt;
    if (heightAt(nx, ny) > 0.02) { cart.x = nx; cart.y = ny; }
    else cart.speed *= 0.4;                          // shore stops the cart
    cart.x = clamp(cart.x, 60, WORLD.w - 60);
    cart.y = clamp(cart.y, 60, WORLD.h - 60);
    p.x = cart.x; p.y = cart.y; p.face = Math.cos(cart.angle) >= 0 ? 1 : -1;
    p.swimming = false;
  } else {
    const mag = Math.hypot(input.x, input.y);
    const sprinting = input.sprint && mag > 0 && p.stamina > 0.02;
    p.stamina = clamp(p.stamina + (sprinting ? -0.32 : 0.22) * dt, 0, 1);
    p.swimming = isWater(p.x, p.y);
    let speed = sprinting ? 305 : 185;
    if (p.swimming) speed *= 0.45;
    else if (biomeAt(p.x, p.y) === 'sand') speed *= 0.8;
    else if (onRoad(p.x, p.y)) speed *= 1.12;
    if (mag > 0.01) {
      const nx = p.x + (input.x / Math.max(mag, 1)) * speed * dt;
      const ny = p.y + (input.y / Math.max(mag, 1)) * speed * dt;
      // Deep water and steep rock block; shallows are swimmable.
      if (heightAt(nx, p.y) > -0.16 && heightAt(nx, p.y) < 0.92) p.x = nx;
      if (heightAt(p.x, ny) > -0.16 && heightAt(p.x, ny) < 0.92) p.y = ny;
      if (input.x !== 0) p.face = input.x > 0 ? 1 : -1;
      p.walk += dt * (sprinting ? 13 : 9);
    }
    p.x = clamp(p.x, 40, WORLD.w - 40);
    p.y = clamp(p.y, 40, WORLD.h - 40);
  }

  // Pickups.
  for (const c of g.coins) {
    if (!c.taken && dist(p.x, p.y, c.x, c.y) < 34) {
      c.taken = true; p.coins++;
      g.events.push({ type: 'coin' });
    }
  }
  const q = currentQuest(g);
  if (q && q.kind === 'collect') {
    for (const s of g.shards) {
      if (!s.taken && dist(p.x, p.y, s.x, s.y) < 44) {
        s.taken = true; p.shards++;
        g.events.push({ type: 'shard', have: p.shards, need: q.count });
        if (p.shards >= q.count) completeQuest(g);
      }
    }
  }

  // Talk / reach quests complete on arrival (on foot for talk).
  const q2 = currentQuest(g);
  if (q2 && q2.kind !== 'collect') {
    const l = landmark(q2.target);
    const near = dist(p.x, p.y, l.x, l.y) < (q2.kind === 'talk' ? 150 : 120);
    if (near && (q2.kind === 'reach' || !cart.occupied)) completeQuest(g);
  }

  // NPCs and animals wander near home.
  const rng = g.rngState;
  for (const n of [...g.npcs, ...g.animals]) {
    n.wait -= dt;
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d < 8) {
      if (n.wait <= 0) {
        const home = n.home ? landmark(n.home) : n;
        const hx = n.home ? home.x + n.dx : n.x, hy = n.home ? home.y + n.dy : n.y;
        const nx = hx + rng.range(-150, 150), ny = hy + rng.range(-120, 120);
        if (heightAt(nx, ny) > 0.05) { n.tx = nx; n.ty = ny; }
        n.wait = rng.range(1.5, 5);
      }
    } else {
      const sp = n.kind ? 42 : 55;
      n.x += ((n.tx - n.x) / d) * sp * dt;
      n.y += ((n.ty - n.y) / d) * sp * dt;
      n.face = n.tx >= n.x ? 1 : -1;
      n.walk += dt * 8;
    }
  }
  return g;
}
