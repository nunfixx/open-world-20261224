// Deterministic staged states for screenshots (?shot=start|play|map|action).
// Each is a genuine render of the shipped game at a good moment.

import { landmark } from './world.js';
import { step } from './sim.js';

export function stageShot(g, name) {
  const village = landmark('village');
  if (name === 'start') {
    g.mode = 'title';
    g.player.x = village.x - 260; g.player.y = village.y + 230;
    g.player.face = 1; g.player.walk = 2.2;
    g.cart.x = village.x - 130; g.cart.y = village.y + 265; g.cart.angle = -0.4;
    g.time = 12.4;
    return { x: village.x - 330, y: village.y + 60 };
  }
  if (name === 'play') {
    // Mid quest 2 in Whisperwood, two shards gathered, third glowing ahead.
    g.mode = 'play';
    g.questIndex = 1;
    g.player.shards = 2; g.player.coins = 37;
    g.shards[0].taken = true; g.shards[1].taken = true;
    const forest = landmark('forest');
    const inland = g.shards.slice(2).sort((a, b) =>
      Math.hypot(a.x - forest.x, a.y - forest.y) - Math.hypot(b.x - forest.x, b.y - forest.y));
    const s = inland[0];
    g.player.x = s.x - 170; g.player.y = s.y + 150;
    g.player.face = 1; g.player.walk = 4.1;
    g.cart.x = s.x - 60; g.cart.y = s.y + 255; g.cart.angle = -0.7;
    g.time = 31.7;
    for (let i = 0; i < 30; i++) step(g, { x: 0, y: 0, sprint: false, interact: false }, 1 / 60);
    g.events.length = 0;
    return { x: g.player.x + 60, y: g.player.y - 30 };
  }
  if (name === 'map') {
    // Quest 4 route across the island, standing at Old Mill Hill.
    g.mode = 'map';
    g.questIndex = 3;
    g.player.shards = 5; g.player.coins = 124;
    const mill = landmark('windmill');
    g.player.x = mill.x + 40; g.player.y = mill.y + 120;
    g.time = 48.2;
    return { x: g.player.x, y: g.player.y };
  }
  if (name === 'action') {
    // Driving the wind-cart down the desert road toward the Sunshrine.
    g.mode = 'play';
    g.questIndex = 3;
    g.player.shards = 5; g.player.coins = 141;
    g.cart.x = 2405; g.cart.y = 1345; g.cart.angle = -0.42; g.cart.speed = 390;
    g.cart.occupied = true;
    g.player.x = g.cart.x; g.player.y = g.cart.y; g.player.face = 1;
    g.time = 63.9;
    for (let i = 0; i < 20; i++) step(g, { x: 0, y: 0, sprint: false, interact: false }, 1 / 60);
    g.cart.speed = 390;
    g.events.length = 0;
    return { x: g.cart.x + 150, y: g.cart.y - 60 };
  }
  return null;
}
