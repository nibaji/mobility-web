import { readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { Instructor } from '../src/bridge/Instructor';
import { bridgeDefinition } from '../src/bridge/definition';
import { renderCatalogue } from './render-catalogue';
import { verifyRenderedGeometry } from './verify-rendered-geometry';

const { checkpoints, duration } = bridgeDefinition;
import type { Angle, Variant } from '../src/bridge/movement';

const theme = readFileSync('src/theme.css', 'utf8').split(":root[data-theme='dark']")[0];
const figure = readFileSync('src/bridge/figure.module.css', 'utf8');
verifyRenderedGeometry();
type Frame = { label: string; time: number; angle?: Angle; variant?: Variant };

function renderScene({ label, time, angle = 'side', variant = 'standard' }: Frame, x: number, y: number) {
  const scene = renderToStaticMarkup(<Instructor progress={time / duration} angle={angle} variant={variant} overlay="alignment" />);
  return `<g transform="translate(${x} ${y})">
    <rect width="368" height="236" rx="10" fill="#fffcf5" stroke="#d9ddd0"/>
    <text x="14" y="23" fill="#1b332b" font-family="Helvetica" font-size="14" font-weight="600">${label}</text>
    <svg x="14" y="34" width="340" height="191" viewBox="0 0 480 270">${scene}</svg>
  </g>`;
}

const illustrations: Frame[] = [
  ...checkpoints.map(({ label, time }) => ({ label: `${label} · ${(time / 1000).toFixed(1)} s`, time })),
  { label: 'Low-back arch · at the hold', time: 2300, variant: 'arch' },
  { label: 'Knees over feet · foot-end view', time: 2300, angle: 'feet' },
  { label: 'Inward knee drift · foot-end view', time: 2300, angle: 'feet', variant: 'knee-drift' },
];

const rootStyles = theme.replace(':root', 'svg').trim();
const overlayStyles = figure.replace(/\.([a-z]+)/g, (_, name) => `[class*="_${name}_"]`);
const frames = illustrations.map((item, index) => renderScene(item, 24 + (index % 3) * 384, 92 + Math.floor(index / 3) * 252)).join('');
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="1184" height="862" viewBox="0 0 1184 862">
<style>${rootStyles} ${overlayStyles}</style>
<rect width="1184" height="862" fill="#f7f4ec"/>
<text x="24" y="43" fill="#1b332b" font-family="Georgia" font-size="31">Glute Bridge checkpoints</text>
<text x="25" y="69" fill="#52645b" font-family="Helvetica" font-size="14">Exercise 22 · Maya’s production renderer · Alignment guides on</text>
${frames}
</svg>`;
writeFileSync('dist/bridge-checkpoints.svg', sheet);

renderCatalogue();
