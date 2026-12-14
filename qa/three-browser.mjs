import assert from 'node:assert/strict';
import { resolve } from 'node:path';

function installTracking({ noWebGL = false } = {}) {
  let id = 0;
  let time = 0;
  const pending = new Map();
  window.requestAnimationFrame = (callback) => { pending.set(++id, callback); return id; };
  window.cancelAnimationFrame = (id) => pending.delete(id);
  Object.defineProperty(performance, 'now', { value: () => time });
  const stats = { clears: 0, buffers: 0, programs: 0, contexts: [], noWebGL, pending: () => pending.size, advance(ms) {
    time += ms;
    const callbacks = [...pending.values()];
    pending.clear();
    callbacks.forEach((callback) => callback(time));
  } };
  window.threeCheck = stats;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    if (kind === 'webgl2' && stats.noWebGL) return null;
    const context = getContext.call(this, kind, ...args);
    if (kind !== 'webgl2' || !context || stats.contexts.includes(context)) return context;

    stats.contexts.push(context);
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

const timers = { polling: 50 };
const url = (base) => `${base}/#exercise/22`;
const canvas = (page) => page.locator('canvas[role="application"]');
const progress = (page) => page.getByRole('slider', { name: 'Movement progress' });
const camera = (page) => page.getByRole('combobox', { name: 'View', exact: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const play = (page) => button(page, 'Play demo');
const step = (page, name) => page.getByRole('heading', { name, exact: true });

async function ready(page) {
  await canvas(page).waitFor();
  await page.waitForFunction(() => document.querySelector('canvas') && window.threeCheck.clears > 0, undefined, timers);
  await page.waitForFunction(() => [...document.querySelectorAll('button')]
    .some((button) => button.getAttribute('aria-label') === 'Play demo' && !button.disabled), undefined, timers);
}

async function advance(page, ...steps) {
  await page.evaluate((steps) => steps.forEach((ms) => window.threeCheck.advance(ms)), steps);
}

async function moveTo(page, time) {
  await progress(page).fill(String(time));
  assert.equal(await progress(page).inputValue(), String(time));
}

async function capture(target, reports, name) {
  return target.screenshot({ path: resolve(reports, `bridge-${name}.png`) });
}

async function desktopChecks(page, base, reports, results) {
  const faults = [];
  const requests = [];
  page.on('pageerror', (error) => faults.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('three-scene-')) requests.push(request.url());
  });
  await page.goto(`${base}/#library`);
  await page.locator('a[href="#exercise/22"]').waitFor();
  assert.equal(requests.length, 0, 'keep the web renderer lazy when browsing the catalogue');
  await page.locator('a[href="#exercise/22"]').click();
  await ready(page);
  assert.equal(requests.length, 1);
  assert.equal(await page.getByRole('tablist').count(), 0);
  assert.equal(await page.locator('svg[role="img"]').count(), 0);
  assert.equal(await button(page, 'Voice').count(), 0);
  assert.equal(await button(page, 'Play step').count(), 0);
  assert.ok(await page.getByRole('radio', { name: 'Off', exact: true }).isChecked());

  const images = new Map();
  for (const [time, name] of [[0, 'setup'], [1000, 'lift'], [2300, 'peak'], [4000, 'lowering']]) {
    await moveTo(page, time);
    images.set(name, await capture(canvas(page), reports, name));
  }
  assert.notDeepEqual(images.get('setup'), images.get('peak'));
  assert.notDeepEqual(images.get('peak'), images.get('lowering'));

  await moveTo(page, 0);
  const next = button(page, 'Next step');
  const previous = button(page, 'Previous step');
  assert.ok(await previous.isDisabled());
  await next.click();
  await step(page, 'Lift your hips').waitFor();
  assert.equal(await progress(page).inputValue(), '0');
  await advance(page, 160);
  const lifting = Number(await progress(page).inputValue());
  assert.ok(lifting > 0 && lifting < 1000, `animated intermediate progress: ${lifting}`);
  await advance(page, 400);
  assert.equal(await progress(page).inputValue(), '1000');
  assert.ok(await play(page).isEnabled());
  await previous.click();
  await advance(page, 160);
  const rollingBack = Number(await progress(page).inputValue());
  assert.ok(rollingBack > 0 && rollingBack < 1000, `animated reverse progress: ${rollingBack}`);
  await advance(page, 400);
  assert.equal(await progress(page).inputValue(), '0');

  // React flushes each native button event before the next Playwright click.
  await next.click();
  await next.click();
  await next.click();
  assert.ok(await next.isDisabled());
  assert.equal(await progress(page).inputValue(), '0');
  await advance(page, 300, 300, 300, 300);
  assert.equal(await progress(page).inputValue(), '5000');
  await step(page, 'Lower and settle').waitFor();
  assert.equal(await page.evaluate(() => window.threeCheck.pending()), 0);

  await moveTo(page, 5850);
  await play(page).click();
  assert.equal(await progress(page).inputValue(), '5850');
  await advance(page, 300);
  assert.equal(await progress(page).inputValue(), '150');
  await step(page, 'Lift your hips').waitFor();
  await advance(page, 400, 400, 400, 400, 400);
  await step(page, 'Hold briefly').waitFor();
  await button(page, 'Pause').click();
  await advance(page, 300);
  assert.equal(await progress(page).inputValue(), '2150');
  await page.getByRole('combobox', { name: 'Speed' }).selectOption('0.5');
  await play(page).click();
  await advance(page, 300);
  assert.equal(await progress(page).inputValue(), '2300');
  await next.click();
  await advance(page, 300);
  assert.ok(Number(await progress(page).inputValue()) > 2300);
  await advance(page, 400, 400, 400, 400, 400, 400);
  assert.equal(await progress(page).inputValue(), '5000');
  assert.equal(await page.evaluate(() => window.threeCheck.pending()), 0);

  await page.getByRole('combobox', { name: 'Speed' }).selectOption('1');
  await moveTo(page, 1000);
  await play(page).click();
  await camera(page).selectOption('feet');
  await page.getByRole('radio', { name: 'Alignment' }).check();
  assert.equal(await progress(page).inputValue(), '1000');
  await advance(page, 250);
  assert.equal(await progress(page).inputValue(), '1250');
  await button(page, 'Pause').click();

  await moveTo(page, 2300);
  const footEnd = await capture(canvas(page), reports, 'foot-end-alignment');
  await camera(page).selectOption('oblique');
  await page.getByRole('radio', { name: 'Contacts' }).check();
  const oblique = await capture(canvas(page), reports, 'oblique-contacts');
  assert.notDeepEqual(footEnd, oblique);
  await page.getByRole('radio', { name: 'Effort' }).check();
  assert.notDeepEqual(oblique, await capture(canvas(page), reports, 'oblique-effort'));
  const box = await canvas(page).boundingBox();
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + 90, center.y + 22, { steps: 4 });
  await page.mouse.up();
  assert.equal(await camera(page).inputValue(), 'custom');
  const rotated = await canvas(page).screenshot();
  await page.mouse.wheel(0, 120);
  assert.notDeepEqual(rotated, await canvas(page).screenshot());
  await button(page, 'Reset view').click();
  assert.equal(await camera(page).inputValue(), 'side');

  await canvas(page).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await camera(page).inputValue(), 'custom');
  const keyboardView = await canvas(page).screenshot();
  await page.keyboard.press('Minus');
  assert.notDeepEqual(keyboardView, await canvas(page).screenshot());
  await page.keyboard.press('Home');
  assert.equal(await camera(page).inputValue(), 'side');
  await page.keyboard.press('Tab');
  assert.ok(await camera(page).evaluate((element) => document.activeElement === element));
  await page.getByRole('radio', { name: 'Effort' }).focus();
  await page.keyboard.press('ArrowLeft');
  assert.ok(await page.getByRole('radio', { name: 'Alignment' }).isChecked());
  assert.equal(await progress(page).inputValue(), '2300');

  const before = await page.evaluate(() => ({ clears: window.threeCheck.clears, pending: window.threeCheck.pending() }));
  await advance(page, 300);
  assert.equal(before.pending, 0);
  assert.equal(await page.evaluate(() => window.threeCheck.clears), before.clears, 'paused scenes do not redraw');

  await page.evaluate(() => window.threeCheck.contexts.at(-1).getExtension('WEBGL_lose_context').loseContext());
  await button(page, 'Retry 3D').waitFor();
  assert.ok(await page.getByRole('status').filter({ hasText: '3D is unavailable' }).isVisible());
  await canvas(page).waitFor({ state: 'detached' });
  assert.ok(await step(page, 'Hold briefly').isVisible());
  assert.equal(await progress(page).inputValue(), '2300');
  await button(page, 'Retry 3D').click();
  await ready(page);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await next.click();
  assert.equal(await progress(page).inputValue(), '5000');
  assert.equal(await page.evaluate(() => window.threeCheck.pending()), 0);
  await play(page).click();
  await advance(page, 200);
  assert.equal(await progress(page).inputValue(), '5200');
  const bridgeCanvas = await canvas(page).elementHandle();
  const bridgeContexts = await page.evaluate(() => window.threeCheck.contexts.length);
  await page.getByRole('link', { name: 'Previous', exact: true }).click();
  await page.waitForURL('**/#exercise/21');
  await ready(page);
  assert.equal(await bridgeCanvas.evaluate((element) => element.isConnected), false);
  await bridgeCanvas.dispose();
  await page.waitForFunction((retired) => {
    const check = window.threeCheck;
    return check.pending() === 0 && check.contexts.slice(0, retired).every((gl) => gl.isContextLost())
      && check.buffers > 0 && check.programs > 0;
  }, bridgeContexts, timers);
  assert.equal(await progress(page).inputValue(), '0');
  await page.goBack();
  await ready(page);
  assert.equal(await progress(page).inputValue(), '0');
  assert.equal(await camera(page).inputValue(), 'side');
  assert.ok(await page.getByRole('radio', { name: 'Off', exact: true }).isChecked());
  await page.goForward();
  await page.waitForURL('**/#exercise/21');
  await ready(page);
  assert.equal(await progress(page).inputValue(), '0');

  for (const hash of ['#learn', '#inspect', '#exercise/22/learn', '#exercise/22/inspect']) {
    await page.goto(base + '/' + hash);
    await ready(page);
    assert.equal(await page.getByRole('tablist').count(), 0);
  }
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await skip.focus();
  assert.equal(await skip.evaluate((element) => getComputedStyle(element).clipPath), 'none');
  await skip.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');
  assert.equal(await skip.evaluate((element) => getComputedStyle(element).clipPath), 'inset(50%)');
  assert.deepEqual(faults, []);
  results.push('PASS real WebGL captures, bidirectional and rapid steps, looping, resume, step cues, guides, camera controls, keyboard, context loss, reduced motion, navigation and legacy URLs.');
}

async function swipe(context, page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const box = await canvas(page).boundingBox();
  const cx = Math.round(box.x + box.width / 2);
  const cy = Math.round(box.y + box.height * .7);
  const cdp = await context.newCDPSession(page);
  try {
    async function send(type, touchPoints) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints }); }
    const startY = Math.round(box.y + box.height / 2);
    const points = (shiftX, shiftY, spread) => [
      { id: 1, x: cx + shiftX - spread, y: startY + shiftY },
      { id: 2, x: cx + shiftX + spread, y: startY + shiftY },
    ];
    await send('touchStart', points(0, 0, 22));
    for (const delta of [14, 32, 64]) await send('touchMove', points(delta, -delta, 22));
    await send('touchEnd', []);
    assert.equal(await camera(page).inputValue(), 'custom');
    assert.equal(await page.evaluate(() => scrollY), 0, 'two-finger camera input must not scroll');
    const rotated = await canvas(page).screenshot();
    await send('touchStart', points(0, 0, 36));
    for (const spread of [30, 23, 15]) await send('touchMove', points(0, 0, spread));
    await send('touchEnd', []);
    assert.notDeepEqual(rotated, await canvas(page).screenshot(), 'pinch changes the projected scale');
    assert.equal(await page.evaluate(() => scrollY), 0);
    await button(page, 'Reset view').click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await send('touchStart', [{ x: cx, y: cy }]);
    for (const distance of [12, 36, 72, 120]) await send('touchMove', [{ x: cx, y: cy - distance }]);
    await send('touchEnd', []);
    await page.waitForFunction(() => scrollY > 0, undefined, timers);
    assert.equal(await camera(page).inputValue(), 'side');
  } finally {
    await cdp.detach();
  }
}

async function viewportChecks(browser, base, reports, results) {
  for (const [width, height, touch] of [[320, 568, true], [390, 844, true], [844, 390, true], [768, 1024, false], [1440, 900, false]]) {
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1, serviceWorkers: 'block',
    });
    try {
      await context.addInitScript(installTracking, {});
      const page = await context.newPage();
      await page.goto(url(base));
      await ready(page);
      const bounds = await canvas(page).evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return {
          ratio: element.width / rect.width, touch: getComputedStyle(element).touchAction,
          overflow: document.documentElement.scrollWidth, width: innerWidth, bottom: rect.bottom, height: innerHeight,
        };
      });
      assert.ok(bounds.bottom <= bounds.height && bounds.overflow <= bounds.width && bounds.touch === 'pan-y',
        `viewport ${width}×${height}: ${JSON.stringify(bounds)}`);
      if (touch) assert.ok(bounds.ratio > 1.97 && bounds.ratio < 2.03);
      if (width === 390) await swipe(context, page);
      await camera(page).selectOption('oblique');
      await page.getByRole('radio', { name: 'Alignment' }).check();
      await moveTo(page, 1000);
      await page.screenshot({ path: resolve(reports, `bridge-layout-${width}x${height}.png`), fullPage: true });
      results.push(`PASS ${width}×${height} WebGL layout${width === 390 ? ', page swipe, two-finger rotation and pinch' : ''}.`);
    } finally {
      await context.close();
    }
  }
}

async function fallbackChecks(browser, base, setChunkAvailable) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    await context.addInitScript(installTracking, { noWebGL: true });
    const page = await context.newPage();
    await page.goto(url(base));
    await button(page, 'Retry 3D').waitFor();
    assert.ok(await step(page, 'Set up').isVisible());
    assert.equal(await page.locator('svg[role="img"]').count(), 0);
    await moveTo(page, 1000);
    await page.evaluate(() => { window.threeCheck.noWebGL = false; });
    await button(page, 'Retry 3D').click();
    await ready(page);
    assert.equal(await progress(page).inputValue(), '1000');

  } finally {
    await context.close();
  }

  const network = await browser.newContext({ serviceWorkers: 'block' });
  try {
    await network.addInitScript(installTracking, {});
    const page = await network.newPage();
    await page.route('**/assets/three-scene-*.js', (route) => route.abort());
    await page.goto(url(base));
    await button(page, 'Retry 3D').waitFor();
    assert.ok(await page.getByRole('status').filter({ hasText: 'could not load' }).isVisible());
    await page.unroute('**/assets/three-scene-*.js');
    await button(page, 'Retry 3D').click();
    await ready(page);
  } finally {
    await network.close();
  }

  const offline = await browser.newContext();
  try {
    await offline.addInitScript(installTracking, {});
    const page = await offline.newPage();
    await page.goto(`${base}/#library`);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, timers);
    assert.ok(await page.evaluate(async () => {
      const names = await caches.keys();
      const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
      return requests.flat().some((request) => request.url.includes('/assets/three-scene-'));
    }), 'precache WebGL before opening the exercise');
    setChunkAvailable(false);
    await offline.setOffline(true);
    await page.goto(`${base}/exercise#exercise/22`);
    await ready(page);
    await moveTo(page, 2300);
  } finally {
    setChunkAvailable(true);
    await offline.close();
  }
}

export async function testThreeBrowser(browser, base, reports, results, setChunkAvailable) {
  const failures = [];
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  try {
    await desktop.addInitScript(installTracking, {});
    const page = await desktop.newPage();
    try {
      await desktopChecks(page, base, reports, results);
    } catch (error) {
      await page.screenshot({ path: resolve(reports, 'bridge-desktop-failure.png') }).catch(() => {});
      failures.push(error);
    }
  } finally {
    await desktop.close();
  }
  try {
    await viewportChecks(browser, base, reports, results);
  } catch (error) {
    failures.push(error);
  }
  try {
    await fallbackChecks(browser, base, setChunkAvailable);
    results.push('PASS WebGL initialization and network errors, retry, and first offline access after shell installation.');
  } catch (error) {
    failures.push(error);
  }
  if (failures.length) throw new Error(failures.map((error) => error.stack).join('\n'));
}
