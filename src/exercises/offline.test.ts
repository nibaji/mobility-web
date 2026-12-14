import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('service worker precaches the full shell and serves it offline on a deep navigation', async () => {
  const script = readFileSync('scripts/sw.template.js','utf8').replace('/* BUILD_INPUTS */ null',
    JSON.stringify({cacheName:'mobility-shell-test',files:['/index.html','/assets/app.js'],lazyFiles:['/assets/three.js']}));
  type Listener = (event: Record<string,unknown>) => void;
  const handlers = new Map<string, Listener>();
  const cached = new Set<string>();
  const deleted: string[] = [];
  let claimed = false;
  let activated = false;
  let online = true;
  let fetchCount = 0;
  const optional = { ok: true, clone: () => 'cached 3D' };
  const responses = new Map<string, string>();
  const shared = new Set(['/assets/old-three.js']);
  const cache = {
    async addAll(requests: {path:string}[]) { requests.forEach(request => cached.add(request.path)); },
    async match(path: string) { return cached.has(path) ? `cached ${path}` : responses.get(path); },
    async put(path: string, response: string) { responses.set(path, response); },
  };
  runInNewContext(script,{
    URL, AbortController, setTimeout, clearTimeout,
    Request: class { path: string; constructor(path: string) { this.path = path; } },
    fetch: async () => {
      fetchCount++;
      if (!online) throw Error('offline');
      return optional;
    },
    caches: {
      open: async () => cache, 
      keys: async () => ['mobility-shell-older','mobility-shell-old','mobility-shell-test','unrelated'],
      match: async (path: string) => shared.has(path) ? `earlier ${path}` : undefined,
      delete: async (key: string) => { deleted.push(key); },
    },
    self: {
      location: { origin: 'https://example.test' },
      addEventListener: (event:string,listener:Listener) => handlers.set(event,listener),
      clients: { claim: async () => { claimed = true; } },
      skipWaiting: async () => { activated = true; },
    },
  });
  async function wait(name: string, fields: Record<string,unknown> = {}) {
    let promise: Promise<unknown> | undefined;
    handlers.get(name)?.({...fields,waitUntil: (value: Promise<unknown>) => { promise = value; }});
    await promise;
  }
  await wait('install');
  assert.deepEqual([...cached],['/','/assets/app.js']);
  const request = (path: string,mode: string) => {
    let response: Promise<unknown> | undefined;
    handlers.get('fetch')?.({
      request: {method:'GET',url:'https://example.test'+path,mode},
      respondWith: (value: Promise<unknown>) => { response = value; },
    });
    return response;
  };
  assert.equal(activated, true, 'A new release does not wait for the reader');
  assert.equal(await request('/anything','navigate'), optional, 'Online, a reload reads the published page');
  assert.equal(await request('/release.json','navigate'), undefined);
  assert.equal(await request('/assets/app.js','cors'),'cached /assets/app.js');
  assert.equal(await request('/unknown','cors'),undefined);
  assert.equal(fetchCount, 1);
  assert.equal(await request('/assets/three.js','cors'), optional);
  assert.equal(fetchCount, 2);
  online = false;
  assert.equal(await request('/anything','navigate'),'cached /');
  assert.equal(await request('/assets/three.js','cors'), 'cached 3D');
  assert.equal(await request('/assets/old-three.js','cors'), 'earlier /assets/old-three.js');
  await wait('activate');
  assert.deepEqual(deleted,['mobility-shell-older'], 'One earlier cache stays for tabs still using it');
  assert.equal(claimed,true);
});

test('service worker copies a redirected shell before answering Safari', async () => {
  const script = readFileSync('scripts/sw.template.js','utf8').replace('/* BUILD_INPUTS */ null',
    JSON.stringify({cacheName:'mobility-shell-test',files:['/index.html']}));
  type Listener = (event: Record<string,unknown>) => void;
  const handlers = new Map<string, Listener>();
  const redirected = {
    redirected: true,
    body: 'shell',
    status: 200,
    statusText: 'OK',
    headers: new Headers({ 'content-type': 'text/html' }),
  };
  runInNewContext(script,{
    URL, Response, Headers, AbortController, setTimeout, clearTimeout,
    Request: class { path: string; constructor(path: string) { this.path = path; } },
    fetch: async () => redirected,
    caches: { open: async () => ({ addAll: async () => {}, match: async (path: string) => path === '/' ? redirected : undefined }) },
    self: {
      location: { origin: 'https://example.test' },
      addEventListener: (event: string, listener: Listener) => handlers.set(event, listener),
      clients: { claim: async () => {} },
      skipWaiting: async () => {},
    },
  });
  let response: Promise<Response> | undefined;
  handlers.get('fetch')?.({
    request: { method: 'GET', url: 'https://example.test/exercise', mode: 'navigate' },
    respondWith: (value: Promise<Response>) => { response = value; },
  });
  const shell = await response;
  assert.equal(shell?.redirected, false);
  assert.equal(await shell?.text(), 'shell');

  let fallback: Promise<Response> | undefined;
  handlers.get('fetch')?.({
    request: { method: 'GET', url: 'https://example.test/index.html', mode: 'cors' },
    respondWith: (value: Promise<Response>) => { fallback = value; },
  });
  const asset = await fallback;
  assert.equal(asset?.redirected, false);
  assert.equal(await asset?.text(), 'shell');
});
