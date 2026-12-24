// Capture the four entry screenshots from the staged ?shot= states.
// Needs serve.ts running (default http://localhost:8931) and headless Chrome.
// Run: node tools/capture.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const entry = join(here, '..');
const shots = JSON.parse(readFileSync(join(entry, 'shots.json'), 'utf8'));
const chrome = process.env.CHROME || '/opt/meta-chromium/chrome';
const base = process.env.BASE || 'http://localhost:8931';

for (const shot of shots) {
  const png = join('/tmp', shot.name.replace('.jpg', '.png'));
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--window-size=1280,820', '--virtual-time-budget=6000',
    `--screenshot=${png}`, `${base}/${shot.query}`,
  ], { stdio: 'pipe' });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png,
    '-q:v', '4', join(entry, 'screenshots', shot.name)]);
  console.log('captured', shot.name);
}
