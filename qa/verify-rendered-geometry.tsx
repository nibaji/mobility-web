import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Instructor } from '../src/bridge/Instructor';
import { ExerciseFigure } from '../src/exercises/Figure';
import { exercises } from '../src/catalogue';
import type { View } from '../src/exercises/movement';

function measure(markup: string, segment: string) {
  const path = markup.match(new RegExp(`data-segment="${segment}"[^>]*><path d="([^"]+)"`))?.[1];
  assert.ok(path, `Missing emitted limb: ${segment}`);
  const length = Number(path.match(/, ([\d.]+) -[\d.]+\s+A/)?.[1]);
  assert.ok(Number.isFinite(length), `Cannot read limb endpoint: ${segment}`);
  return length;
}

function footTransforms(markup: string) {
  return Array.from(markup.matchAll(/data-contact="(?:near|far)-foot" transform="([^"]+)"/g), ([, transform]) => transform);
}

function extractRenderedPoints(markup: string) {
  const points: Array<[number, number]> = [];
  for (const m of markup.matchAll(/translate\(([\d.-]+)\s+([\d.-]+)\)\s*rotate\(([\d.-]+)\)">\s*<path d="M0\s+[\d.-]+\s+Q[\d.-]+\s+[\d.-]+\s+([\d.-]+)/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    const deg = Number(m[3]) * Math.PI / 180;
    const len = Number(m[4]);
    points.push([x, y], [x + len * Math.cos(deg), y + len * Math.sin(deg)]);
  }
  for (const m of markup.matchAll(/<(?:circle|ellipse)[^>]*cx="([\d.-]+)"[^>]*cy="([\d.-]+)"/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    if (x === 395 && y === 55) continue;
    points.push([x, y]);
  }
  return points;
}

function maxPointShift(markupA: string, markupB: string) {
  const ptsA = extractRenderedPoints(markupA);
  const ptsB = extractRenderedPoints(markupB);
  assert.equal(ptsA.length, ptsB.length, 'Comparison point count mismatch');
  let maxShift = 0;
  for (let i = 0; i < ptsA.length; i++) {
    maxShift = Math.max(maxShift, Math.hypot(ptsA[i][0] - ptsB[i][0], ptsA[i][1] - ptsB[i][1]));
  }
  return maxShift;
}

export function verifyRenderedGeometry() {
  const stationary = ['translate(362 197)', 'translate(362 197)'];
  const segments = [['near-thigh', 105], ['far-thigh', 105], ['near-shin', 100], ['far-shin', 100]] as const;
  const samples = [0, .05, .0833, .1667, .25, .39, .53, .6667, .75, .9, 1];
  for (const variant of ['standard', 'arch', 'partial'] as const) {
    for (const progress of samples) {
      const markup = renderToStaticMarkup(<Instructor progress={progress} angle="side" variant={variant} />);
      for (const [name, expected] of segments) assert.ok(Math.abs(measure(markup, name) - expected) < 1e-7);
      assert.deepEqual(footTransforms(markup), stationary);
      assert.match(markup, /transform="translate\(13 0\)" data-projection="far-leg"/);
    }
  }

  const standard = renderToStaticMarkup(<Instructor progress={.4} angle="feet" variant="standard" overlay="alignment" />);
  const drift = renderToStaticMarkup(<Instructor progress={.4} angle="feet" variant="knee-drift" overlay="alignment" />);
  for (const x of [208, 272]) {
    assert.ok(standard.includes(`<circle cx="${x}"`));
  }
  for (const x of [228, 252]) {
    assert.ok(drift.includes(`<circle cx="${x}"`));
  }
  const feet = (markup: string) => Array.from(markup.matchAll(/<path d="M([^"]+) h18 l3 12 q-12 10 -24 0Z"/g), ([, position]) => position);
  assert.equal(feet(standard).length, 2);
  assert.deepEqual(feet(standard), feet(drift));

  // Verify camera framing (no viewBox clipping) and meaningful mistake comparison separation across all 22 modules.
  for (const ex of exercises) {
    if (ex.kind !== 'catalogue') continue;
    for (const angle of ex.instruction.angles) {
      for (const t of [0, 0.16, 0.25, 0.5, 0.75, 1]) {
        const markup = renderToStaticMarkup(
          <ExerciseFigure id={ex.movement} label={ex.instruction.conventionalName} progress={t} angle={angle.id as View} variant="standard" overlay="contacts" />,
        );
        for (const [x, y] of extractRenderedPoints(markup)) {
          assert.ok(x >= 0 && x <= 480, `Horizontal clipping on ${ex.number} (${angle.id} @ ${t}): x=${x}`);
          assert.ok(y >= 4 && y <= 266, `Vertical clipping on ${ex.number} (${angle.id} @ ${t}): y=${y}`);
        }
      }
    }

    const mistake = ex.instruction.examples.find(e => e.id === 'mistake');
    assert.ok(mistake?.comparison, `Missing mistake comparison on ${ex.number}`);
    const t = mistake.comparison.time / ex.instruction.duration;
    const angle = mistake.comparison.angle;
    const stdMarkup = renderToStaticMarkup(
      <ExerciseFigure id={ex.movement} label={ex.instruction.conventionalName} progress={t} angle={angle} variant="standard" overlay="alignment" />,
    );
    const misMarkup = renderToStaticMarkup(
      <ExerciseFigure id={ex.movement} label={ex.instruction.conventionalName} progress={t} angle={angle} variant="mistake" overlay="alignment" />,
    );
    assert.notEqual(stdMarkup, misMarkup, `Identical mistake SVG on ${ex.number}`);
    const shift = maxPointShift(stdMarkup, misMarkup);
    assert.ok(shift >= 4, `Mistake comparison visually indistinguishable (${shift.toFixed(1)}px) on ${ex.number} in ${angle} view`);
  }

  console.log('SVG regression passed: bridge invariants plus all 21 catalogue modules verified for framing and comparison separation.');
}
