// shots.mjs — takes DRIFTLIGHT's four screenshots with headless Chrome.
// Serves game/ locally, opens each staged scene (?scene=…&seed=7) at
// 1280x800, and writes JPEGs into screenshots/. Run: node shots.mjs
// Uses the puppeteer install prepared at ~/workspace/skill-installs/pptr.

import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('/home/hatch/workspace/skill-installs/pptr/package.json');
const puppeteer = require('puppeteer');

const root = fileURLToPath(new URL('.', import.meta.url));
const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = join(gameDir, path === '/' ? 'index.html' : path);
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(8371, r));

const ALL_SCENES = [
  ['cover', '01-cover.jpg'],
  ['encounter', '02-encounter.jpg'],
  ['course', '03-course.jpg'],
  ['discovery', '04-discovery.jpg'],
];
const only = process.argv[2];
const SCENES = only ? ALL_SCENES.filter(([name]) => name === only) : ALL_SCENES;
// Every scene shoots seed 7: its third system composes the densest cover
// (a warmer seed was tried and framed worse - more empty space, no life).
const seedFor = () => 7;

const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });

const problems = [];
page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console: ${msg.text()}`); });
page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
page.on('requestfailed', (req) => problems.push(`requestfailed: ${req.url()}`));
page.on('request', (req) => { if (!req.url().startsWith('http://localhost:8371')) problems.push(`external request: ${req.url()}`); });

for (const [scene, name] of SCENES) {
  await page.goto(`http://localhost:8371/index.html?scene=${scene}&seed=${seedFor(scene)}`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 1100));
  await page.screenshot({ path: join(shotsDir, name), type: 'jpeg', quality: 82 });
  console.log(`shot ${name} (scene=${scene})`);
}

await browser.close();
server.close();
if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exitCode = 1; }
else console.log('no console errors, no failed or external requests');
