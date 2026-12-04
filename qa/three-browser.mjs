import assert from 'node:assert/strict';
import { resolve } from 'node:path';

function installTracking({ noWebGL = false } = {}) {
  let id = 0;
  let time = 0;
  const pending = new Map();
  window.requestAnimationFrame = (callback) => { pending.set(++id, callback); return id; };
  window.cancelAnimationFrame = (id) => pending.delete(id);
  Object.defineProperty(performance, 'now', { value: () => time });
  const contexts = [];
  const stats = { clears: 0, buffers: 0, programs: 0, contexts, pending: () => pending.size, advance(ms) {
    time += ms;
    const callbacks = [...pending.values()];
    pending.clear();
    callbacks.forEach((callback) => callback(time));
  } };
  window.threeCheck = stats;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    if (kind === 'webgl2' && noWebGL) return null;
    const context = getContext.call(this, kind, ...args);
    if (kind !== 'webgl2' || !context || contexts.includes(context)) return context;

    contexts.push(context);
    for (const [method, counter] of [['clear', 'clears'], ['deleteBuffer', 'buffers'], ['deleteProgram', 'programs']]) {
      const original = context[method].bind(context);
      context[method] = (...values) => {
        stats[counter]++;
        return original(...values);
      };
    }
    return context;
  };
}

const selector = (page) => page.getByRole('combobox', { name: 'Experimental renderer' });
const progress = (page) => page.getByRole('slider', { name: 'Movement progress' });
const pollWithTimers = { polling: 50 }; // Playback fixtures own requestAnimationFrame.
const canvas = (page) => page.locator('canvas[role="img"]');

async function moveTo(page, time) {
  await progress(page).fill(String(time));
  assert.equal(await progress(page).inputValue(), String(time));
}

async function render3d(page) {
  const alreadyMounted = await canvas(page).count();
  const initialClears = await page.evaluate(() => window.threeCheck.clears);
  await selector(page).selectOption('3d');
  await canvas(page).first().waitFor();
  if (!alreadyMounted) {
    await page.waitForFunction((initial) => window.threeCheck.clears > initial, initialClears, pollWithTimers);
  }
}

async function screenshot(stage, reports, name) {
  return stage.screenshot({ path: resolve(reports, `bridge-${name}.png`) });
}

export async function testThreeBrowser(browser, base, reports, results, setChunkAvailable) {
  const contexts = [];
  const stage = (page) => page.locator('[role="tabpanel"]:not([hidden])').getByRole('img');
  const timings = [[0, 'setup'], [1000, 'intermediate'], [2000, 'peak'], [2300, 'hold'], [4000, 'lower'], [5400, 'return']];
  try {
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    contexts.push(desktop);
    await desktop.addInitScript(installTracking, {});
    const page = await desktop.newPage();
    const faults = [];
    const chunks = [];
    page.on('pageerror', (error) => faults.push(error.message));
    page.on('request', (request) => {
      if (request.url().includes('ThreeStage-')) chunks.push(request.url());
    });
    await page.goto(`${base}/#exercise/22/inspect`);
    await stage(page).waitFor();
    assert.equal(await selector(page).inputValue(), 'svg');
    assert.equal(chunks.length, 0);
    for (const [time, phase] of timings) {
      await moveTo(page, time);
      await screenshot(stage(page), reports, `svg-${phase}`);
    }

    await moveTo(page, 1000);
    const svgPose = await page.locator('[data-segment="near-thigh"]').getAttribute('transform');
    await render3d(page);
    assert.equal(await progress(page).inputValue(), '1000');
    assert.equal(chunks.length, 1);
    const captures = new Map();
    for (const [time, phase] of timings) {
      await moveTo(page, time);
      captures.set(phase, await screenshot(canvas(page), reports, `three-side-${phase}`));
    }
    assert.notDeepEqual(captures.get('setup'), captures.get('peak'), 'WebGL changed pixels between setup and peak');
    results.push(`PASS Chromium ${browser.version()} captured WebGL at six 1440×900 desktop checkpoints.`);
    await moveTo(page, 1000);
    await selector(page).selectOption('svg');
    assert.equal(await progress(page).inputValue(), '1000');
    assert.equal(await page.locator('[data-segment="near-thigh"]').getAttribute('transform'), svgPose);
    await page.waitForFunction(() => window.threeCheck.contexts[0].isContextLost(), undefined, pollWithTimers);
    assert.ok(await page.evaluate(() => window.threeCheck.buffers > 0 && window.threeCheck.programs > 0));

    await render3d(page);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.evaluate(() => window.threeCheck.advance(200));
    assert.equal(await progress(page).inputValue(), '1200');
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    const frozen = await page.evaluate(() => ({ clears: window.threeCheck.clears, frames: window.threeCheck.pending() }));
    await page.evaluate(() => window.threeCheck.advance(200));
    assert.equal(await progress(page).inputValue(), '1200');
    assert.equal(frozen.frames, 0);
    assert.equal(await page.evaluate(() => window.threeCheck.clears), frozen.clears);
    await page.getByRole('combobox', { name: 'Speed' }).selectOption('0.5');
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await page.evaluate(() => window.threeCheck.advance(200));
    assert.equal(await progress(page).inputValue(), '1300');
    const disposal = await page.evaluate(() => ({
      count: window.threeCheck.contexts.length,
      buffers: window.threeCheck.buffers,
    }));
    await selector(page).selectOption('svg');
    await page.evaluate(() => window.threeCheck.advance(200));
    assert.equal(await progress(page).inputValue(), '1400');
    assert.ok(await page.evaluate((old) =>
      window.threeCheck.contexts[old.count - 1].isContextLost() && window.threeCheck.buffers > old.buffers, disposal));
    await render3d(page);
    await page.getByRole('button', { name: 'Pause', exact: true }).click();

    const view = page.getByRole('combobox', { name: 'View' });
    await view.selectOption('feet');
    await moveTo(page, 2300);
    await screenshot(canvas(page), reports, 'three-foot-end');
    await view.selectOption('oblique');
    await screenshot(canvas(page), reports, 'three-oblique');
    const orbit = page.getByRole('slider', { name: 'Orbit' });
    const beforeOrbit = await canvas(page).screenshot();
    await orbit.fill('80');
    const afterOrbit = await canvas(page).screenshot();
    assert.notDeepEqual(beforeOrbit, afterOrbit, 'orbit changed the rendered view');
    await page.getByRole('slider', { name: 'Zoom' }).fill('0.75');
    assert.notDeepEqual(afterOrbit, await canvas(page).screenshot(), 'zoom changed the rendered view');
    await page.getByRole('button', { name: 'Reset camera' }).click();
    assert.equal(await orbit.inputValue(), '0');
    assert.equal(await page.getByRole('slider', { name: 'Zoom' }).inputValue(), '1');
    await page.getByRole('button', { name: 'Low-back arch' }).click();
    await canvas(page).nth(1).waitFor();
    assert.notDeepEqual(await screenshot(canvas(page).first(), reports, 'three-standard-alignment'),
      await screenshot(canvas(page).nth(1), reports, 'three-back-arch'));
    await page.getByRole('button', { name: 'Knees inward' }).click();
    assert.notDeepEqual(await screenshot(canvas(page).first(), reports, 'three-standard-knees'),
      await screenshot(canvas(page).nth(1), reports, 'three-knees-inward'));
    await page.getByRole('button', { name: 'Smaller lift' }).click();
    await screenshot(canvas(page), reports, 'three-smaller-lift');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('tab', { name: 'Learn' }).click();
    await page.getByText('Static poses are shown until you choose Play.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Voice', exact: true }).getAttribute('aria-pressed'), 'false');
    await page.getByRole('tab', { name: 'Inspect' }).click();
    await render3d(page);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (let sample = 0; sample < 12; sample++) {
      await page.evaluate(() => window.threeCheck.advance(120));
    }
    assert.equal(await progress(page).inputValue(), '1440');
    await page.getByRole('button', { name: 'Pause', exact: true }).click();

    await page.evaluate(() => window.threeCheck.contexts.at(-1).getExtension('WEBGL_lose_context').loseContext());
    await page.getByRole('status').filter({ hasText: '3D is unavailable' }).waitFor();
    assert.equal(await selector(page).inputValue(), 'svg');
    assert.equal(await progress(page).inputValue(), '1440');
    await render3d(page);
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await page.getByRole('link', { name: 'Previous', exact: true }).click();
    await page.waitForURL('**/#exercise/21/learn');
    await canvas(page).waitFor({ state: 'detached' });
    await selector(page).waitFor({ state: 'detached' });
    await page.waitForFunction(() => window.threeCheck.pending() === 0 && window.threeCheck.contexts.every((gl) => gl.isContextLost()),
      undefined, pollWithTimers);
    await page.goBack();
    await selector(page).waitFor();
    assert.equal(await selector(page).inputValue(), 'svg');
    assert.equal(await progress(page).inputValue(), '0');
    assert.deepEqual(faults, []);
    results.push('PASS desktop renderer switching, camera controls, playback synchronization, context loss and route cleanup.');

    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block',
    });
    contexts.push(mobile);
    await mobile.addInitScript(installTracking, {});
    const phone = await mobile.newPage();
    await phone.goto(`${base}/#exercise/22/inspect`);
    await render3d(phone);
    await phone.getByRole('combobox', { name: 'View' }).selectOption('oblique');
    await moveTo(phone, 1000);
    const bounds = await canvas(phone).evaluate((element) => ({
      ratio: element.width / element.getBoundingClientRect().width,
      noOverflow: document.documentElement.scrollWidth <= innerWidth,
      touch: getComputedStyle(element).touchAction,
    }));
    assert.ok(bounds.ratio > 1.97 && bounds.ratio < 2.03 && bounds.noOverflow && bounds.touch === 'auto');
    await phone.screenshot({ path: resolve(reports, 'bridge-three-mobile.png'), fullPage: true });
    await checkTouchScroll(mobile, phone);
    const before = await canvas(phone).evaluate((element) => element.width);
    await phone.setViewportSize({ width: 844, height: 390 });
    await phone.waitForFunction((old) => document.querySelector('canvas').width !== old, before, pollWithTimers);
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await phone.screenshot({ path: resolve(reports, 'bridge-three-mobile-landscape.png'), fullPage: true });
    results.push('PASS 390×844 and 844×390 touch emulation. DPR cap, resize and page scrolling from the canvas.');
    await checkOffline(browser, base, contexts, setChunkAvailable);
    results.push('PASS offline: uncached 3D falls back at the current pose, cached 3D renders after a reload.');

    const blocked = await browser.newContext({ serviceWorkers: 'block' });
    contexts.push(blocked);
    await blocked.addInitScript(installTracking, { noWebGL: true });
    const fallback = await blocked.newPage();
    await fallback.goto(`${base}/#exercise/22/inspect`);
    await moveTo(fallback, 2300);
    await selector(fallback).selectOption('3d');
    await fallback.getByRole('status').filter({ hasText: '3D is unavailable' }).waitFor();
    assert.equal(await progress(fallback).inputValue(), '2300');
    assert.equal(await canvas(fallback).count(), 0);
    assert.equal(await selector(fallback).inputValue(), 'svg');
    await fallback.route('**/assets/ThreeStage-*.js', (route) => route.abort());
    await fallback.reload();
    await selector(fallback).selectOption('3d');
    await fallback.getByRole('status').filter({ hasText: '3D is unavailable' }).waitFor();
    assert.equal(await selector(fallback).inputValue(), 'svg');
    results.push('PASS matching SVG/3D position, pause/resume, seek, speed, navigation, resource disposal and fallback.');
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
}

async function checkTouchScroll(context, page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const box = await canvas(page).boundingBox();
  const cdp = await context.newCDPSession(page);
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height * .8);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (const distance of [12, 36, 72, 120]) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - distance }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => scrollY > 0, undefined, pollWithTimers);
  await cdp.detach();
}

async function checkOffline(browser, base, contexts, setChunkAvailable) {
  const context = await browser.newContext();
  contexts.push(context);
  await context.addInitScript(installTracking, {});
  const page = await context.newPage();
  const url = `${base}/#exercise/22/inspect`;
  await page.goto(url);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, pollWithTimers);
  const cached3d = () => page.evaluate(async () => {
    const keys = await caches.keys();
    return (await Promise.all(keys.map(async (key) => (await caches.open(key)).keys())))
      .flat().some((request) => new URL(request.url).pathname.includes('/assets/ThreeStage-'));
  });
  assert.equal(await cached3d(), false, 'the production shell must not precache Three.js');

  // Chromium can apply Playwright's offline state to the page target while a
  // separate service worker still has network access. Cut off the optional
  // asset at the test origin too, and prove the warmed worker serves it anyway.
  try {
    setChunkAvailable(false);
    await context.setOffline(true);
    await page.reload();
    await moveTo(page, 1000);
    await selector(page).selectOption('3d');
    await page.getByRole('status').filter({ hasText: '3D is unavailable' }).waitFor();
    assert.equal(await progress(page).inputValue(), '1000');

    setChunkAvailable(true);
    await context.setOffline(false);
    await page.reload();
    await render3d(page);
    assert.equal(await cached3d(), true);

    setChunkAvailable(false);
    await context.setOffline(true);
    await page.reload();
    await render3d(page);
    await moveTo(page, 2300);
  } finally {
    setChunkAvailable(true);
  }
}
