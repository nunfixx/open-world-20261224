// Embervale world data: one big island, five zones, named landmarks,
// roads between them, and the quest chain that crosses the whole map.
// Pure data + terrain maths; the renderer and simulation both read this.

import { fbm, clamp, dist } from './rng.js';

export const WORLD = { w: 3400, h: 2500 };

// Landmarks: id, display name, position, kind (drives the drawing).
export const LANDMARKS = [
  { id: 'village',    name: 'Ember Village',   x: 1420, y: 1780, kind: 'village' },
  { id: 'lighthouse', name: 'Gullspire Light', x: 560,  y: 2050, kind: 'lighthouse' },
  { id: 'forest',     name: 'Whisperwood',     x: 760,  y: 1080, kind: 'forest' },
  { id: 'castle',     name: 'Crownspire Keep', x: 1750, y: 760,  kind: 'castle' },
  { id: 'windmill',   name: 'Old Mill Hill',   x: 2180, y: 1560, kind: 'windmill' },
  { id: 'shrine',     name: 'Sunshrine',       x: 2820, y: 1180, kind: 'shrine' },
  { id: 'peak',       name: 'Frostpeak',       x: 1420, y: 380,  kind: 'peak' },
  { id: 'harbor',     name: 'Tideharbor',      x: 2280, y: 2050, kind: 'harbor' },
  { id: 'lake',       name: 'Mirror Lake',     x: 1150, y: 1420, kind: 'lake' },
];
export const landmark = (id) => LANDMARKS.find((l) => l.id === id);

// Roads are polylines through waypoints; the cart is fast on them.
export const ROADS = [
  [[560, 2050], [900, 1980], [1180, 1880], [1420, 1780]],                       // lighthouse -> village
  [[1420, 1780], [1280, 1600], [1150, 1420], [950, 1240], [760, 1080]],         // village -> lake -> forest
  [[760, 1080], [1050, 950], [1400, 840], [1750, 760]],                         // forest -> castle
  [[1420, 1780], [1750, 1700], [2180, 1560], [2450, 1380], [2820, 1180]],       // village -> mill -> shrine
  [[2180, 1560], [2240, 1820], [2280, 2050]],                                   // mill -> harbor
  [[1750, 760], [2050, 900], [2450, 1050], [2820, 1180]],                       // castle -> shrine
  [[1750, 760], [1600, 560], [1420, 380]],                                      // castle -> frostpeak
];

// Terrain height in roughly [-1, 1]; below 0 is sea / lake water.
export function heightAt(x, y) {
  const nx = (x - WORLD.w / 2) / (WORLD.w / 2);
  const ny = (y - WORLD.h / 2) / (WORLD.h / 2);
  const island = 1 - (nx * nx * 0.92 + ny * ny * 1.05);       // ellipse falloff
  let h = island * 1.15 - 0.28 + (fbm(x / 620, y / 620, 7) - 0.5) * 0.55;
  // Frostpeak massif in the north.
  h += Math.max(0, 1 - dist(x, y, 1420, 380) / 620) ** 2 * 0.85;
  // Mirror Lake basin.
  h -= Math.max(0, 1 - dist(x, y, 1150, 1420) / 320) ** 2 * 1.0;
  // Flatten pads under landmarks so buildings sit on dry, level ground.
  for (const l of LANDMARKS) {
    if (l.kind === 'lake' || l.kind === 'peak') continue;
    const d = dist(x, y, l.x, l.y);
    const r = l.kind === 'village' ? 300 : 190;
    if (d < r) {
      const t = clamp(1 - d / r, 0, 1);
      h = h * (1 - t * 0.85) + 0.34 * (t * 0.85);
    }
  }
  return h;
}

// Biome name for a point — drives ground colour and map colour.
export function biomeAt(x, y) {
  const h = heightAt(x, y);
  if (h < -0.06) return 'deepwater';
  if (h < 0.015) return 'water';
  if (h < 0.07) return 'sand';
  if (h > 0.84) return 'snow';
  if (h > 0.72) return 'rock';
  // eastern dunes with an organic, noise-broken edge
  if (x > 2380 - fbm(x / 340, y / 340, 47) * 420 && y > 620 && y < 1820) return 'desert';
  if (x < 1400 && y < 1650 && fbm(x / 300, y / 300, 21) > 0.36) return 'forest';
  if (fbm(x / 260, y / 260, 33) > 0.56) return 'meadow';
  return 'grass';
}

export const isWater = (x, y) => heightAt(x, y) < 0.015;
export const isLand = (x, y) => heightAt(x, y) >= 0.03;

// Distance from a point to the nearest road centreline.
export function roadDist(x, y) {
  let best = 1e9;
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      best = Math.min(best, dist(x, y, ax + dx * t, ay + dy * t));
    }
  }
  return best;
}
export const onRoad = (x, y) => roadDist(x, y) < 34;

// The quest chain: five tasks that walk the player across the island.
export const QUESTS = [
  {
    id: 'elder', title: 'The Elder\'s Request',
    text: 'Speak with Elder Maren in Ember Village',
    target: 'village', kind: 'talk', npc: 'Maren', reward: 20,
  },
  {
    id: 'shards', title: 'Shards of the Sun',
    text: 'Gather 5 sun shards in Whisperwood',
    target: 'forest', kind: 'collect', count: 5, reward: 40,
  },
  {
    id: 'keeper', title: 'Light for Gullspire',
    text: 'Bring the shards to Keeper Tomas at Gullspire Light',
    target: 'lighthouse', kind: 'talk', npc: 'Tomas', reward: 40,
  },
  {
    id: 'beacon', title: 'The Desert Beacon',
    text: 'Cross the island and light the Sunshrine beacon',
    target: 'shrine', kind: 'reach', reward: 60,
  },
  {
    id: 'crown', title: 'The Sunken Crown',
    text: 'Return the crown gem to Crownspire Keep',
    target: 'castle', kind: 'reach', reward: 100,
  },
];

export const NPCS = [
  { name: 'Maren', role: 'Village Elder', home: 'village', dx: -40, dy: 30, hue: '#7a4a8c' },
  { name: 'Tomas', role: 'Lighthouse Keeper', home: 'lighthouse', dx: 55, dy: 45, hue: '#2e6f8e' },
  { name: 'Pip', role: 'Cartwright', home: 'village', dx: 120, dy: 80, hue: '#b85c38' },
  { name: 'Sera', role: 'Shrine Warden', home: 'shrine', dx: -70, dy: 60, hue: '#c9a227' },
  { name: 'Bram', role: 'Harbor Master', home: 'harbor', dx: -30, dy: -20, hue: '#3f7a4e' },
  { name: 'Wren', role: 'Mill Keeper', home: 'windmill', dx: 60, dy: 70, hue: '#8c5a2e' },
];
