import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { allOffline, catalogueChecks } from './catalogue-browser.mjs';
import { testThreeBrowser } from './three-browser.mjs';
import { measureWebGL } from './three-performance.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.MOBILITY_PLAYWRIGHT_MODULE || 'playwright');
const dist = resolve('dist');
const reports = resolve('test-results');
await mkdir(reports,{recursive:true});
const shell = await readFile(resolve(dist,'index.html'),'utf8');
const serviceWorker = await readFile(resolve(dist,'sw.js'),'utf8');
const baseline = process.env.MOBILITY_UPGRADE_DIST && resolve(process.env.MOBILITY_UPGRADE_DIST);
let serveBaseline = false;
const metadata = JSON.parse(await readFile(resolve(dist,'release.json'),'utf8'));
let updated = false;
let bridgeChunkAvailable = true;
const types = {html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',png:'image/png',webmanifest:'application/manifest+json'};
const server = createServer(async (request,response) => {
  try {
    const path = new URL(request.url,'http://localhost').pathname;
    if (!bridgeChunkAvailable && /^\/assets\/three-scene-.*\.js$/.test(path)) {
      response.destroy();
      return;
    }
    const root = serveBaseline ? baseline : dist;
    const file = resolve(root,'.'+path);
    if (file !== root && !file.startsWith(root+sep)) { response.writeHead(404).end(); return; }
    if (path === '/index.html') {
      response.writeHead(302, { Location: '/' }).end();
      return;
    }
    const navigation = path === '/' || path === '/exercise';
    if (navigation && !serveBaseline) {
      response.setHeader('Content-Type','text/html');
      response.setHeader('Cache-Control','no-store');
      response.end(updated ? shell.replace('</body>','<span id="pwa-test-version">updated</span></body>') : shell);
      return;
    }
    if (path === '/sw.js' && !serveBaseline) {
      response.setHeader('Content-Type','text/javascript');
      response.setHeader('Cache-Control','no-store');
      response.end(updated ? serviceWorker.replace(metadata.cache,`${metadata.cache}-ci-update`) : serviceWorker);
      return;
    }
    if (serveBaseline && (navigation || path === '/sw.js')) response.setHeader('Cache-Control', 'no-store');
    if (serveBaseline && navigation) {
      response.setHeader('Content-Type', 'text/html');
      response.end(await readFile(resolve(root, 'index.html')));
      return;
    }
    response.setHeader('Content-Type',types[path.slice(path.lastIndexOf('.')+1)] || 'application/octet-stream');
    response.end(await readFile(file));
  } catch { response.writeHead(404).end(); }
});
await new Promise((done,fail) => server.once('error',fail).listen(0,'127.0.0.1',done));
const base = `http://127.0.0.1:${server.address().port}`;
let browser, page;
const messages = [];
try {
  const three = process.argv.includes('--three');
  browser = await chromium.launch({
    executablePath: process.env.MOBILITY_CHROME || undefined,
    args: three && process.env.MOBILITY_HARDWARE_WEBGL !== '1'
      ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
  });
  try {
    const context = await browser.newContext();
    page = await context.newPage();
    await page.goto(`${base}/#exercise/12/learn`);
    await page.getByRole('heading',{name:'Cat and Camel'}).waitFor();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const appearance = page.getByRole('button',{name:/^Appearance/});
    await appearance.click();
    await appearance.click();
    await context.setOffline(true);
    await page.goto(`${base}/exercise#exercise/22/inspect`);
    await page.getByRole('heading',{name:'Glute Bridge'}).waitFor();
    assert.match(await page.getByRole('button',{name:/^Appearance/}).getAttribute('aria-label'),/Dark$/);
    messages.push('PASS controlled app serves an offline deep link and keeps appearance.');
    await context.setOffline(false);
    updated = true;
    // One ordinary reload shows the published page; nobody has to accept the update.
    await page.reload();
    await page.locator('#pwa-test-version').waitFor();
    assert.match(await page.getByRole('button',{name:/^Appearance/}).getAttribute('aria-label'),/Dark$/);
    assert.equal(await page.getByRole('button',{name:'Reload to update'}).count(), 0);
    messages.push('PASS a single reload applies a new release and preserves appearance.');
    await page.goto(`${base}/#library`);
    await page.getByRole('heading',{name:'Neck mobility'}).waitFor();
    assert.equal(await page.locator('a[href*="routine"], a[href*="powerlifting"]').count(), 0, 'The library links to a personal page');
    // The old routine address still works, and lands on the plain one.
    await page.goto(`${base}/#daily-routine`);
    await page.waitForURL(`${base}/routine`);
    await page.getByRole('heading',{level:1,name:'Daily routine'}).waitFor();
    assert.deepEqual(await page.getByRole('heading',{level:2}).allTextContents(), ['Standing dynamic','Standing stretches and lunges','Mat']);
    assert.equal(await page.locator('meta[name="robots"][content^="noindex"]').count(), 1);
    // The six reused lessons and every registered routine move (at least the three samples) have 3D.
    const playable = await page.getByRole('button',{name:/^Play preview of/}).count();
    const cards = await page.locator('section ul > li').count();
    assert.equal(playable, cards - await page.getByText('3D demonstration coming').count(), 'Only moves with 3D get a play button');
    assert.ok(playable >= 9, `Only ${playable} moves have 3D`);
    assert.equal(await page.locator('img[src="/previews/routine-arm-circles.png"]').count(), 1);
    const canvases = page.locator('canvas');
    // One live preview at a time, and its button turns into pause.
    await page.getByRole('button',{name:'Play preview of Bird dog',exact:true}).click();
    await page.getByRole('button',{name:'Pause preview of Bird dog',exact:true}).waitFor();
    await canvases.first().waitFor();
    await page.getByRole('button',{name:'Play preview of Cat and Camel',exact:true}).click();
    await page.getByRole('button',{name:'Pause preview of Cat and Camel',exact:true}).waitFor();
    await page.getByRole('button',{name:'Play preview of Bird dog',exact:true}).waitFor();
    assert.equal(await canvases.count(), 1);
    await page.getByRole('button',{name:'Pause preview of Cat and Camel',exact:true}).click();
    await page.getByRole('button',{name:'Play preview of Cat and Camel',exact:true}).waitFor();
    // Opening a move shows 3D in a modal with play and reset, and its description with a video link.
    await page.getByRole('button',{name:'Bird dog',exact:true}).click();
    const dialog = page.getByRole('dialog',{name:'Bird dog'});
    await dialog.waitFor();
    await dialog.getByRole('application',{name:/Interactive 3D demonstration/}).waitFor();
    await dialog.getByRole('button',{name:'Pause',exact:true}).waitFor();
    assert.equal(await canvases.count(), 1, 'The card preview and the modal must not both hold a WebGL context');
    assert.equal(await dialog.getByRole('button',{name:'Info'}).count(), 0);
    assert.match(await dialog.getByRole('link',{name:/^Watch a video:/}).getAttribute('href'), /^https:\/\//);
    await dialog.getByRole('heading',{name:'What it targets'}).waitFor();
    assert.equal(await dialog.getByRole('link',{name:'Open the full guided lesson'}).getAttribute('href'), '/#exercise/20');
    await dialog.getByRole('button',{name:'Pause',exact:true}).click();
    await dialog.getByRole('button',{name:'Play',exact:true}).waitFor();
    await dialog.getByRole('button',{name:'Reset view'}).click();
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Bird dog');
    // A routine move with its own 3D opens a working modal too.
    await page.getByRole('button',{name:'Wrist circles',exact:true}).click();
    const written = page.getByRole('dialog',{name:'Wrist circles'});
    await written.waitFor();
    await written.locator('canvas').waitFor();
    await written.getByRole('button',{name:'Pause',exact:true}).waitFor();
    assert.equal(await written.getByRole('button',{name:'Pause',exact:true}).isDisabled(), false);
    await written.getByRole('heading',{name:'Steps'}).waitFor();
    await page.keyboard.press('Escape');
    await written.waitFor({state:'detached'});
    // The powerlifting page opens on the tab its address names, and the tabs change both.
    await page.goto(`${base}/powerlifting/bench`);
    await page.getByRole('heading',{level:1,name:'Powerlifting'}).waitFor();
    assert.equal(await page.getByRole('tab',{name:'Bench'}).getAttribute('aria-selected'), 'true');
    await page.getByRole('button',{name:'Paused bench press',exact:true}).waitFor();
    await page.getByRole('tab',{name:'Deadlift'}).click();
    await page.getByRole('button',{name:'Conventional deadlift',exact:true}).waitFor();
    assert.equal(new URL(page.url()).pathname, '/powerlifting/deadlift');
    await page.goto(`${base}/#library`);
    assert.equal(await page.locator('meta[name="robots"]').count(), 0);
    messages.push('PASS the hidden routine gallery previews one move at a time, opens 3D in a modal with play, reset, its description and a video link, and asks search engines to skip it.');
  } catch (error) {
    messages.push(`FAIL browser upgrade checks: ${error.message}`);
    if (page) await page.screenshot({path:resolve(reports,'browser-failure.png')}).catch(() => {});
    process.exitCode = 1;
  }
  if (three) {
    updated = false;
    if (baseline) {
      const context = await browser.newContext();
      try {
        serveBaseline = true;
        const upgrade = await context.newPage();
        await upgrade.goto(`${base}/#exercise/22`);
        await upgrade.getByRole('heading', { name: 'Glute Bridge' }).waitFor();
        await upgrade.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
        const appearance = upgrade.getByRole('button', { name: /^Appearance/ });
        await appearance.click();
        await appearance.click();
        serveBaseline = false;
        updated = true;
        // The published worker may serve its own shell until the new worker takes over.
        await upgrade.evaluate(async () => {
          const changed = new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
          await (await navigator.serviceWorker.ready).update();
          await changed;
        });
        await upgrade.reload();
        await upgrade.locator('#pwa-test-version').waitFor();
        await upgrade.getByRole('application', { name: /Interactive 3D demonstration/ }).waitFor();
        assert.match(await upgrade.getByRole('button', { name: /^Appearance/ }).getAttribute('aria-label'), /Dark$/);
        await context.setOffline(true);
        await upgrade.goto(`${base}/exercise#exercise/18`);
        await upgrade.getByRole('application', { name: /Interactive 3D demonstration/ }).waitFor();
        messages.push('PASS upgrade from the previous release: new worker takes over, one reload shows it, offline 3D deep link works.');
      } catch (error) {
        messages.push(`FAIL published-release upgrade checks: ${error.stack}`);
        process.exitCode = 1;
      } finally {
        serveBaseline = false;
        updated = false;
        await context.close();
      }
    }
    try {
      await testThreeBrowser(browser, base, reports, messages, (available) => { bridgeChunkAvailable = available; });
    } catch (error) {
      messages.push(`FAIL 3D browser checks: ${error.stack}`);
      process.exitCode = 1;
    }
    try {
      await catalogueChecks(browser, base, reports, messages);
      await allOffline(browser, base, (available) => { bridgeChunkAvailable = available; });
      messages.push('PASS all 22 3D exercises offline after service-worker readiness.');
    } catch (error) {
      messages.push(`FAIL catalogue checks: ${error.stack}`);
      process.exitCode = 1;
    }
    try {
      const timings = [];
      for (const number of ['03', '08', '10', '16', '22']) {
        const sample = await measureWebGL(browser, base, number);
        timings.push(sample);
        messages.push(`Browser timing exercise ${number} (${sample.backend}): frame interval p50 ${sample.frameIntervalMs.p50} ms / p95 ${sample.frameIntervalMs.p95} ms; draw task p50 ${sample.drawTaskMs.p50} ms; elapsed WebGL p50 ${sample.gpuTimerMs?.p50 ?? 'unavailable'} ms.`);
      }
      await writeFile(resolve(reports, 'three-performance.json'), JSON.stringify(timings, null, 2) + '\n');
    } catch (error) {
      messages.push(`FAIL 3D browser timing: ${error.stack}`);
      process.exitCode = 1;
    }
  }
} catch (error) {
  messages.push(`FAIL ${error.message}`);
  if (page) await page.screenshot({path:resolve(reports,'browser-failure.png')}).catch(() => {});
  process.exitCode = 1;
} finally {
  console.log(messages.join('\n'));
  await writeFile(resolve(reports,'browser.txt'),messages.join('\n')+'\n');
  await browser?.close();
  server.closeAllConnections();
  await new Promise(done => server.close(done));
}
