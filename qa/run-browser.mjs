import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { testThreeBrowser } from './three-browser.mjs';
import { measureWebGL } from './three-performance.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.MOBILITY_PLAYWRIGHT_MODULE || 'playwright');
const dist = resolve('dist');
const reports = resolve('test-results');
await mkdir(reports,{recursive:true});
const shell = await readFile(resolve(dist,'index.html'),'utf8');
const serviceWorker = await readFile(resolve(dist,'sw.js'),'utf8');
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
    const file = resolve(dist,'.'+path);
    if (file !== dist && !file.startsWith(dist+sep)) { response.writeHead(404).end(); return; }
    const navigation = path === '/' || path === '/index.html' || path === '/exercise';
    if (navigation) {
      response.setHeader('Content-Type','text/html');
      response.setHeader('Cache-Control','no-store');
      response.end(updated ? shell.replace('</body>','<span id="pwa-test-version">updated</span></body>') : shell);
      return;
    }
    if (path === '/sw.js') {
      response.setHeader('Content-Type','text/javascript');
      response.setHeader('Cache-Control','no-store');
      response.end(updated ? serviceWorker.replace(metadata.cache,`${metadata.cache}-ci-update`) : serviceWorker);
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
    await page.goto(`${base}/browser-checks.html`);
    const results = page.locator('#results.pass, #results.fail');
    await results.waitFor({ timeout:90_000 });
    messages.push(await results.innerText());
    assert.match(messages.at(-1), /All browser checks passed\./);
    await page.goto(`${base}/#exercise/12/learn`);
    await page.getByRole('heading',{name:'Cat and Camel'}).waitFor();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await page.getByRole('combobox',{name:'Appearance'}).selectOption('dark');
    await context.setOffline(true);
    await page.goto(`${base}/exercise#exercise/22/inspect`);
    await page.getByRole('heading',{name:'Glute Bridge'}).waitFor();
    assert.equal(await page.getByRole('combobox',{name:'Appearance'}).inputValue(),'dark');
    messages.push('PASS controlled app serves an offline deep link and keeps appearance.');
    await context.setOffline(false);
    updated = true;
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.getByRole('button',{name:'Reload to update'}).click();
    await page.locator('#pwa-test-version').waitFor();
    assert.equal(await page.getByRole('combobox',{name:'Appearance'}).inputValue(),'dark');
    messages.push('PASS service worker update activates on request and preserves appearance.');
  } catch (error) {
    messages.push(`FAIL SVG browser checks: ${error.message}`);
    if (page) await page.screenshot({path:resolve(reports,'browser-failure.png')}).catch(() => {});
    process.exitCode = 1;
  }
  if (three) {
    updated = false;
    try {
      await testThreeBrowser(browser, base, reports, messages, (available) => { bridgeChunkAvailable = available; });
    } catch (error) {
      messages.push(`FAIL 3D browser checks: ${error.stack}`);
      process.exitCode = 1;
    }
    try {
      const performance = await measureWebGL(browser, base);
      const { frameIntervalMs, drawTaskMs, gpuTimerMs } = performance;
      await writeFile(resolve(reports, 'bridge-three-performance.json'), JSON.stringify(performance, null, 2) + '\n');
      messages.push(`Browser timing (${performance.backend}): animation-frame interval p50 ${frameIntervalMs.p50} ms / p95 ${frameIntervalMs.p95} ms; WebGL task p50 ${drawTaskMs.p50} ms / p95 ${drawTaskMs.p95} ms. GPU timer: ${gpuTimerMs ? `p50 ${gpuTimerMs.p50} ms / p95 ${gpuTimerMs.p95} ms` : 'unavailable or disjoint'}.`);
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
