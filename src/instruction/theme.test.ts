import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const script = read('public/theme.js');

test('the theme and browser colour are set before the app loads', () => {
  const css = read('src/theme.css');
  const paper = [...css.matchAll(/--paper: (#[0-9a-f]{6});/g)].map((match) => match[1]);
  assert.equal(paper.length, 2);
  for (const [stored, systemDark, theme] of [[null, false, 'light'], [null, true, 'dark'], ['light', true, 'light'], ['dark', false, 'dark'], ['blocked', true, 'dark']] as const) {
    const meta = { content: '' };
    const documentElement = { dataset: {} as { theme?: string } };
    runInNewContext(script, {
      window: { localStorage: { getItem: () => { if (stored === 'blocked') throw new Error('blocked'); return stored; } } },
      matchMedia: () => ({ matches: systemDark }),
      document: { documentElement, querySelector: () => meta },
    });
    assert.equal(documentElement.dataset.theme, theme);
    assert.equal(meta.content, paper[theme === 'light' ? 0 : 1]);
  }
  const html = read('index.html');
  assert.ok(html.indexOf('name="theme-color"') < html.indexOf('<script src="/theme.js"></script>'));
});

test('the offline shell and release archive include the theme script', () => {
  assert.match(read('scripts/build-offline.mjs'), /'theme\.js'/);
  // The release archive takes everything in public/, where the script lives.
  assert.match(read('scripts/package-production.mjs'), /readdirSync\('public'\)/);
});
