import { readFileSync, writeFileSync } from 'node:fs';

const directory = new URL('../dist/', import.meta.url);
let html = readFileSync(new URL('index.html', directory), 'utf8');
html = html.replace(/<script type="module" crossorigin src="\/([^"]+)"><\/script>/, (_, name) =>
  `<script type="module">${readFileSync(new URL(name, directory), 'utf8').replace(/<\/script/gi, '<\\/script')}</script>`);
html = html.replace(/<link rel="stylesheet" crossorigin href="\/([^"]+)">/, (_, name) =>
  `<style>${readFileSync(new URL(name, directory), 'utf8')}</style>`);
if (!html.includes('<style>') || !html.includes('<script type="module">')) {
  throw new Error('Production HTML assets could not be inlined');
}
writeFileSync(new URL('mobility.html', directory), html);

const harness = readFileSync(new URL('./browser-checks.template.html', import.meta.url), 'utf8');
writeFileSync(new URL('browser-checks.html', directory), harness.replace('APP_BASE64', Buffer.from(html).toString('base64')));
