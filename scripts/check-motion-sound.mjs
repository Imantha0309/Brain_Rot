import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const browser = await chromium.launch({ headless: true });
const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass, detail });

async function makePage(options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ...options,
  });
  await context.addInitScript(() => {
    localStorage.setItem('brain-upgrade:v1', JSON.stringify({
      savedAt: Date.now(),
      settings: { name: 'Dilan Perera', theme: 'light', focusMin: 25, shortMin: 5, longMin: 15 },
      tasks: [], day: null, stats: null, notes: [], goals: {}, train: {}, month: {}, queue: [],
    }));
  });
  const page = await context.newPage();
  const errors = [];
  const soundRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('/sounds/')) soundRequests.push(request.url());
  });
  return { context, page, errors, soundRequests };
}

const sourceRegistry = fs.readFileSync(path.join(root, 'src/config/sounds.js'), 'utf8');
const servedRegistry = fs.readFileSync(path.join(root, 'public/src/config/sounds.js'), 'utf8');
check('registry mirror matches src/config', sourceRegistry === servedRegistry);

const registry = await browser.newPage();
const registryResponse = await registry.request.get('http://127.0.0.1:3000/src/config/sounds.js');
check('registry is browser-accessible', registryResponse.status() === 200, `status ${registryResponse.status()}`);
const registryText = await registryResponse.text();
check('registry maps all sound keys', ['tick', 'complete', 'timerStart', 'timerEnd', 'save'].every((key) => registryText.includes(`${key}:`)));
await registry.close();

const { context, page, errors, soundRequests } = await makePage();
await page.goto('http://127.0.0.1:3000/#/home', { waitUntil: 'networkidle' });
await page.waitForSelector('#main .panel');

check('sound toggle is present', await page.locator('[data-action="sound-toggle"]').count() === 1);
check('nav indicator is present', await page.locator('.nav-indicator:not([hidden])').count() >= 1);

const homeIndex = await page.locator('.sidebar .nav-indicator').evaluate((node) => node.style.getPropertyValue('--active-index'));
await page.locator('.sidebar a[href="#/timetable"]').click();
await page.waitForFunction(() => document.querySelector('#main').getAnimations().length > 0, null, { timeout: 2000 }).catch(() => {});
const routeAnimated = await page.evaluate(() => document.querySelector('#main').getAnimations().length > 0);
check('route change animates main', routeAnimated);
await page.waitForTimeout(300);
const tableIndex = await page.locator('.sidebar .nav-indicator').evaluate((node) => node.style.getPropertyValue('--active-index'));
check('nav indicator follows active route', homeIndex === '0' && tableIndex === '1', `${homeIndex} -> ${tableIndex}`);

await page.goto('http://127.0.0.1:3000/#/stats', { waitUntil: 'networkidle' });
await page.waitForTimeout(350);
const barsAnimated = await page.evaluate(() => [...document.querySelectorAll('.chart [data-progress-value]')].every((node) => {
  const target = `${node.dataset.progressValue}%`;
  return node.style.height === target;
}));
check('progress bars reach their target', barsAnimated);

await page.locator('[data-action="sound-toggle"]').click();
const mutedLabel = await page.locator('[data-action="sound-toggle"]').getAttribute('aria-label');
const storedWhileMuted = await page.evaluate(() => localStorage.getItem('brain-upgrade:sound-enabled'));
check('toggle switches to unmute label', mutedLabel === 'Unmute sound', mutedLabel);
check('mute state persists', storedWhileMuted === '0', String(storedWhileMuted));
check('toggle keeps keyboard focus', await page.evaluate(() => document.activeElement?.dataset?.action === 'sound-toggle'));

await page.goto('http://127.0.0.1:3000/#/settings', { waitUntil: 'networkidle' });
check('settings checkbox reflects mute', !(await page.locator('[name="soundEnabled"]').isChecked()));
await page.locator('[data-action="sound-toggle"]').click();
check('toggle restores sound', await page.locator('[data-action="sound-toggle"]').getAttribute('aria-label') === 'Mute sound');

for (const width of [1440, 1024, 768, 390]) {
  await page.setViewportSize({ width, height: 900 });
  for (const route of ['home', 'timetable', 'calendar', 'focus', 'train']) {
    await page.goto(`http://127.0.0.1:3000/#/${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(120);
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
    check(`${route} at ${width} has no horizontal overflow`, fits);
  }
}

check('no sound asset requests while registry is empty', soundRequests.length === 0, soundRequests.join(', '));
check('no console errors', errors.length === 0, errors.join(' | '));
await context.close();

const reduced = await makePage({ reducedMotion: 'reduce' });
await reduced.page.goto('http://127.0.0.1:3000/#/home', { waitUntil: 'networkidle' });
const reducedAnimations = await reduced.page.evaluate(() => document.getAnimations().length);
check('reduced motion skips view animation', reducedAnimations === 0, String(reducedAnimations));
const reducedTransition = await reduced.page.locator('.sidebar .nav-indicator').evaluate((node) => getComputedStyle(node).transitionDuration);
check('reduced motion removes nav transition', reducedTransition.split(',').every((value) => Number.parseFloat(value) <= 0.001), reducedTransition);
check('no console errors with reduced motion', reduced.errors.length === 0, reduced.errors.join(' | '));
await reduced.context.close();

await browser.close();
console.log(JSON.stringify(results, null, 2));
if (results.some((item) => !item.pass)) process.exitCode = 1;
