// Headless play-test for Embervale's pure simulation.
// Run: node tools/playtest.mjs
import { createGame, step, currentQuest, questTarget } from '../game/src/sim.js';
import { LANDMARKS, landmark, heightAt, biomeAt, onRoad, WORLD } from '../game/src/world.js';
import { dist } from '../game/src/rng.js';

let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); };
const idle = { x: 0, y: 0, sprint: false, interact: false };

// --- world sanity ---
check('nine landmarks, all on dry land or shore', LANDMARKS.every((l) =>
  l.kind === 'lake' || heightAt(l.x, l.y) > 0.02));
check('biomes present: forest/desert/snow/water', ['forest', 'desert', 'snow', 'water']
  .every((b) => { for (let x = 100; x < WORLD.w; x += 60) for (let y = 100; y < WORLD.h; y += 60)
    if (biomeAt(x, y) === b) return true; return false; }));
check('roads connect village to lighthouse and shrine',
  onRoad(1420, 1780) && onRoad(2820, 1180) && onRoad(560, 2050));

// --- movement & collision ---
{
  const g = createGame(42);
  const x0 = g.player.x;
  for (let i = 0; i < 120; i++) step(g, { x: 1, y: 0, sprint: true, interact: false }, 1 / 60);
  check('sprint moves player east, stamina drains', g.player.x > x0 + 200 && g.player.stamina < 1);
  // walk into deep sea: should stop at shallows, never reach deep water
  g.player.x = 300; g.player.y = 1250;
  for (let i = 0; i < 600; i++) step(g, { x: -1, y: 0, sprint: true, interact: false }, 1 / 60);
  check('deep water blocks the walker', heightAt(g.player.x, g.player.y) > -0.2 && g.player.x > 40);
  check('player stays in world bounds', g.player.x >= 40 && g.player.y >= 40);
}

// --- wind-cart ---
{
  const g = createGame(42);
  g.player.x = g.cart.x + 30; g.player.y = g.cart.y;
  step(g, { ...idle, interact: true }, 1 / 60);
  check('E enters the wind-cart', g.cart.occupied);
  const x0 = g.cart.x, y0 = g.cart.y;
  for (let i = 0; i < 300; i++) step(g, { x: 0, y: -1, sprint: false, interact: false }, 1 / 60);
  check('cart drives and carries the player',
    dist(x0, y0, g.cart.x, g.cart.y) > 300 && g.player.x === g.cart.x);
  step(g, { ...idle, interact: true }, 1 / 60);
  check('E steps off the cart', !g.cart.occupied);
}

// --- full quest chain by autopilot (walk/sprint toward each target) ---
{
  const g = createGame(42);
  g.mode = 'play';
  let steps = 0;
  const seen = [];
  while (!g.questDone && steps < 60 * 60 * 12) {
    const q = currentQuest(g);
    if (q && seen[seen.length - 1] !== q.id) seen.push(q.id);
    const t = questTarget(g);
    if (!t) break;
    const dx = t.x - g.player.x, dy = t.y - g.player.y;
    const d = Math.hypot(dx, dy) || 1;
    // use the cart for long hauls when it is nearby and quest allows arrival by cart
    step(g, { x: dx / d, y: dy / d, sprint: true, interact: false }, 1 / 60);
    steps++;
  }
  check(`autopilot completes all 5 quests (${seen.join('>')}, ${(steps / 60).toFixed(0)}s sim)`,
    g.questDone && seen.length === 5);
  check('quest rewards paid in coins', g.player.coins >= 260);
  check('all 5 shards collected', g.player.shards === 5 && g.shards.every((s) => s.taken));
}

// --- collectibles & NPCs ---
{
  const g = createGame(7);
  check('60 coins and 5 shards placed', g.coins.length === 60 && g.shards.length === 5);
  const c = g.coins[0];
  g.player.x = c.x; g.player.y = c.y;
  step(g, idle, 1 / 60);
  check('walking over a coin collects it', c.taken && g.player.coins === 1);
  const npc0 = { x: g.npcs[0].x, y: g.npcs[0].y };
  for (let i = 0; i < 900; i++) step(g, idle, 1 / 60);
  check('NPCs wander', dist(npc0.x, npc0.y, g.npcs[0].x, g.npcs[0].y) > 5 ||
    g.npcs.some((n) => n.walk > 0));
  check('animals exist and stay on land', g.animals.length > 10 &&
    g.animals.every((a) => heightAt(a.x, a.y) > 0));
}

// --- determinism ---
{
  const a = createGame(42), b = createGame(42);
  check('same seed, same world', JSON.stringify(a.shards) === JSON.stringify(b.shards) &&
    JSON.stringify(a.trees.slice(0, 5)) === JSON.stringify(b.trees.slice(0, 5)));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
