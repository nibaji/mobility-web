import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { exercises } from '../src/catalogue.ts';

const canvas = (page) => page.getByRole('application', { name: /Interactive 3D demonstration/ });
const play = (page) => page.getByRole('button', { name: 'Play demo', exact: true });
const slider = (page) => page.getByRole('slider', { name: 'Movement progress' });

async function ready(page) {
  await canvas(page).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('button')]
    .some((item) => item.getAttribute('aria-label') === 'Play demo' && !item.disabled));
}

function trackViewportContexts() {
  const contexts = [];
  const original = HTMLCanvasElement.prototype.getContext;
  window.mobilityViewportCount = () => contexts.reduce((active, reference) => {
    const context = reference.deref();
    return active + Number(Boolean(context && !context.isContextLost()));
  }, 0);
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    const context = original.call(this, kind, ...args);
    if (kind === 'webgl2' && context && !contexts.some((reference) => reference.deref() === context)) {
      contexts.push(new WeakRef(context));
    }
    return context;
  };
}

export async function catalogueChecks(browser, base, reports, results) {
  const destination = resolve(reports, 'webgl-poses');
  await mkdir(destination, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  const rows = [];
  try {
    await context.addInitScript(trackViewportContexts);
    const page = await context.newPage();
    const protocol = await context.newCDPSession(page);
    const memory = [];
    async function sampleMemory(label, count) {
      await page.waitForFunction((active) => window.mobilityViewportCount() === active, count);
      await protocol.send('HeapProfiler.collectGarbage');
      const { usedSize, totalSize } = await protocol.send('Runtime.getHeapUsage');
      memory.push({ label, liveWebGLContexts: count, jsUsedBytes: usedSize, jsHeapCapacityBytes: totalSize });
    }
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${base}/#library`);
    const cards = page.locator('a[href^="#exercise/"]');
    assert.equal(await cards.count(), 22);
    assert.equal(await page.locator('canvas').count(), 0);
    await sampleMemory('cold catalogue', 0);
    await page.locator('a[href="#exercise/22"]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('img[src^="/previews/"]')].slice(-2)
      .every((image) => image.complete && image.naturalWidth === 320));
    const scroll = await page.evaluate(() => scrollY);
    assert.ok(scroll > 0);
    await page.locator('a[href="#exercise/22"]').click();
    await ready(page);
    await page.getByRole('link', { name: 'Library' }).click();
    await page.waitForFunction((initial) => Math.abs(scrollY - initial) <= 2, scroll);

    for (const exercise of exercises) {
      await page.goto(`${base}/#exercise/${exercise.number}/inspect`);
      await ready(page);
      assert.equal(await page.getByRole('tablist').count(), 0);
      assert.equal(await page.locator('svg[role="img"]').count(), 0);
      assert.equal(await slider(page).inputValue(), '0');
      assert.ok(await page.getByRole('radio', { name: 'Off', exact: true }).isChecked());
      assert.ok(await page.getByRole('heading', { name: exercise.instruction.conventionalName }).isVisible());
      await page.waitForFunction(() => window.mobilityViewportCount() === 1);
      if (exercise.id % 5 === 0 || exercise.id === 22) await sampleMemory(exercise.number, 1);
      const { checkpoints } = exercise.instruction;
      const times = [...new Set(checkpoints.map(({ time }) => Math.round(time / 10) * 10))];
      const duration = exercise.instruction.duration;
      const images = [];
      for (const time of times) {
        await slider(page).fill(String(time));
        if (time > 0 && time < duration) assert.ok(await page.getByRole('region', { name: 'Exercise instructions' }).isVisible());
        const filename = `${exercise.number}-${String(time).padStart(5, '0')}.png`;
        images.push({ filename, bytes: await canvas(page).screenshot({ path: resolve(destination, filename) }) });
      }
      assert.ok(images.slice(1, -1).some(({ bytes }) => !bytes.equals(images[0].bytes)), `Frame changes for ${exercise.number}`);
      const view = page.getByRole('combobox', { name: 'View' });
      const alternative = await view.locator('option').nth(1).getAttribute('value');
      await view.selectOption(alternative);
      await page.getByRole('radio', { name: 'Alignment' }).check();
      await slider(page).fill(String(times[1]));
      const filename = `${exercise.number}-alignment.png`;
      await canvas(page).screenshot({ path: resolve(destination, filename) });
      rows.push({ id: exercise.number, title: exercise.instruction.conventionalName,
        images: [...images.map((image) => image.filename), filename] });
    }
    await page.getByRole('link', { name: 'Library' }).click();
    await page.locator('canvas').waitFor({ state: 'detached' });
    await sampleMemory('catalogue after 22 lessons', 0);
    await writeFile(resolve(reports, 'three-navigation-memory.json'), JSON.stringify(memory, null, 2) + '\n');
    results.push('PASS every visited exercise has one live WebGL context and the catalogue releases the last context.');
    assert.deepEqual(errors, []);
    const escape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    await writeFile(resolve(destination, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Mobility WebGL review</title>
      <style>body{font:16px system-ui;margin:2rem;background:#eef2ee;color:#172d23}section{margin-block:1.5rem}
      .row{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:.5rem}figure{margin:0}img{display:block;width:100%;height:auto}</style>
      <h1>Mobility WebGL pose review</h1>
      ${rows.map(({ id, title, images }) => `<section><h2>${id} · ${escape(title)}</h2><div class="row">
      ${images.map((image) => `<figure><img src="${image}" alt=""><figcaption>${image}</figcaption></figure>`).join('')}</div></section>`).join('')}`);
    results.push('PASS all 22 legacy exercise URLs, unified UI, catalogue previews, scroll restoration, and actual WebGL checkpoint and alternate-view screenshots.');
  } finally {
    await context.close();
  }
}

export async function allOffline(browser, base, setNetwork) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(`${base}/#library`);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    setNetwork(false);
    await context.setOffline(true);
    await page.reload();
    await page.locator('a[href="#exercise/01"]').click();
    for (const exercise of exercises) {
      await page.waitForURL(`**/#exercise/${exercise.number}`);
      await page.getByRole('heading', { name: exercise.instruction.conventionalName, exact: true, level: 1 }).waitFor();
      await ready(page);
      assert.ok(await play(page).isEnabled());
      if (exercise.id !== 22) await page.getByRole('link', { name: 'Next', exact: true }).click();
    }
  } finally {
    setNetwork(true);
    await context.close();
  }
}
